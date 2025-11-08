import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ExcelService } from './excel.service';
import { ExcelProcessor } from './excel.processor';
import { ExcelController } from './excel.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({
      name: 'excel-processing',
    }),
  ],
  controllers: [ExcelController],
  providers: [ExcelService, ExcelProcessor],
  exports: [ExcelService],
})
export class ExcelModule {}
