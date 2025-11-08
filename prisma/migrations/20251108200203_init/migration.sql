-- CreateEnum
CREATE TYPE "ExcelStatus" AS ENUM ('CREATED', 'PROCESSING', 'COMPLETED');

-- CreateTable
CREATE TABLE "processed_excels" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "status" "ExcelStatus" NOT NULL DEFAULT 'CREATED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "processed_excels_pkey" PRIMARY KEY ("id")
);
