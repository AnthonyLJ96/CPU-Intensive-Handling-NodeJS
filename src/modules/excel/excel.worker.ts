import { parentPort, workerData } from 'worker_threads';
import * as ExcelJS from 'exceljs';
import { CellValue } from 'exceljs';

(async () => {
  try {
    const { buffer } = workerData;

    const fileBuffer = Buffer.from(buffer) as Buffer;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);

    const worksheet = workbook.worksheets[0];
    const rows: Array<{
      row: number;
      data: CellValue[] | { [key: string]: CellValue };
    }> = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      rows.push({
        row: rowNumber,
        data: row.values,
      });

      // Send progress updates back to main thread
      if (parentPort && rowNumber % 100 === 0) {
        parentPort.postMessage({
          type: 'progress',
          processed: rowNumber,
          total: worksheet.rowCount,
        });
      }
    });

    // Send final result back to main thread
    if (parentPort) {
      parentPort.postMessage({
        type: 'complete',
        data: rows,
        totalRows: rows.length,
      });
    }
  } catch (error) {
    console.error(error);
    if (parentPort) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      parentPort.postMessage({
        type: 'error',
        error: errorMessage,
      });
    }
  }
})();
