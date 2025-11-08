/*
  Warnings:

  - The values [CREATED] on the enum `ExcelStatus` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[job_id]` on the table `processed_excels` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ExcelStatus_new" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
ALTER TABLE "public"."processed_excels" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "processed_excels" ALTER COLUMN "status" TYPE "ExcelStatus_new" USING ("status"::text::"ExcelStatus_new");
ALTER TYPE "ExcelStatus" RENAME TO "ExcelStatus_old";
ALTER TYPE "ExcelStatus_new" RENAME TO "ExcelStatus";
DROP TYPE "public"."ExcelStatus_old";
ALTER TABLE "processed_excels" ALTER COLUMN "status" SET DEFAULT 'QUEUED';
COMMIT;

-- AlterTable
ALTER TABLE "processed_excels" ADD COLUMN     "failed_reason" TEXT,
ADD COLUMN     "file_size" INTEGER,
ADD COLUMN     "job_id" TEXT,
ADD COLUMN     "processed_at" TIMESTAMP(3),
ADD COLUMN     "progress" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "total_rows" INTEGER,
ALTER COLUMN "status" SET DEFAULT 'QUEUED';

-- CreateIndex
CREATE UNIQUE INDEX "processed_excels_job_id_key" ON "processed_excels"("job_id");
