import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import * as fs from 'fs/promises';
import { PrismaService } from '../prisma/prisma.service';

@Processor('excel-processing')
export class ExcelProcessor extends WorkerHost {
  private readonly logger = new Logger(ExcelProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing job ${job.id}`);
    const { rowId, filePath, originalFilename } = job.data as {
      rowId: string;
      filePath: string;
      originalFilename: string;
    };

    try {
      // Update status to PROCESSING
      await this.prisma.processedExcel.update({
        where: { id: rowId },
        data: {
          status: 'PROCESSING',
          progress: 0,
        },
      });

      const buffer = await fs.readFile(filePath);

      const result = await new Promise((resolve, reject) => {
        const worker = new Worker(path.join(__dirname, 'excel.worker.js'), {
          workerData: { buffer: Array.from(buffer) },
        });

        worker.on('message', async (message) => {
          if (message.type === 'progress') {
            // Update job progress in Redis AND PostgreSQL
            const progress = Math.round(
              (message.processed / message.total) * 100,
            );
            await job.updateProgress(progress);

            // Update progress in database
            await this.prisma.processedExcel.update({
              where: { id: rowId },
              data: { progress },
            });

            this.logger.log(`Job ${job.id} progress: ${progress}%`);
          }

          if (message.type === 'complete') {
            this.logger.log(`Job ${job.id} completed`);
            resolve({
              filename: originalFilename,
              totalRows: message.totalRows,
              data: message.data,
              processedAt: new Date(),
            });
          }

          if (message.type === 'error') {
            reject(new Error(message.error));
          }
        });

        // Handle worker errors
        worker.on('error', (error) => {
          this.logger.error(`Worker error: ${error.message}`);
          reject(error);
        });

        // Handle worker exit
        worker.on('exit', (code) => {
          if (code !== 0) {
            reject(new Error(`Worker stopped with exit code ${code}`));
          }
        });
      });

      // Update database with completion
      await this.prisma.processedExcel.update({
        where: { id: rowId },
        data: {
          status: 'COMPLETED',
          progress: 100,
          totalRows: (result as any).totalRows,
          processedAt: (result as any).processedAt,
        },
      });

      // Clean up file after successful processing
      try {
        await fs.unlink(filePath);
        this.logger.log(`Deleted file: ${filePath}`);
      } catch (error) {
        this.logger.error(`Failed to delete file: ${filePath}`, error);
      }

      return result;
    } catch (error) {
      // Update database with failure
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';

      await this.prisma.processedExcel.update({
        where: { id: rowId },
        data: {
          status: 'FAILED',
          failedReason: errorMessage,
        },
      });

      this.logger.error(`Job ${job.id} failed: ${errorMessage}`);
      throw error;
    }
  }
}
