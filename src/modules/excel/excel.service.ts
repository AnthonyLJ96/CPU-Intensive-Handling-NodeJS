import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as fs from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ExcelService {
  private readonly logger = new Logger(ExcelService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads');

  constructor(
    private prisma: PrismaService,
    @InjectQueue('excel-processing') private readonly excelQueue: Queue,
  ) {
    this.ensureUploadDirExists();
  }

  private async ensureUploadDirExists() {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
      this.logger.log(`Upload directory ready: ${this.uploadDir}`);
    } catch (error) {
      this.logger.error('Failed to create upload directory', error);
    }
  }

  async queueExcelProcessing(
    file: Express.Multer.File,
  ): Promise<{ jobId: string; rowId: string; status: string }> {
    const rowId = uuidv4();

    const fileExtension = path.extname(file.originalname);
    const fileName = `${rowId}${fileExtension}`;
    const filePath = path.join(this.uploadDir, fileName);

    await fs.writeFile(filePath, file.buffer);
    this.logger.log(`File saved: ${filePath}`);

    await this.prisma.processedExcel.create({
      data: {
        id: rowId,
        name: file.originalname,
        file: filePath,
        fileSize: file.size,
        status: 'QUEUED',
      },
    });
    this.logger.log(`Database record created for: ${rowId}`);

    const job = await this.excelQueue.add(
      'process-excel',
      {
        rowId,
        filePath,
        originalFilename: file.originalname,
        size: file.size,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      },
    );

    await this.prisma.processedExcel.update({
      where: { id: rowId },
      data: { jobId: job.id },
    });

    return {
      jobId: job.id || '',
      rowId,
      status: 'QUEUED',
    };
  }
}
