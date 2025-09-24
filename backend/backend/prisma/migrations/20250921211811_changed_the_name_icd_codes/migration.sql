/*
  Warnings:

  - You are about to drop the `ICDCodes` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `indexTerms` DROP FOREIGN KEY `indexTerms_icdCodeId_fkey`;

-- DropIndex
DROP INDEX `indexTerms_icdCodeId_fkey` ON `indexTerms`;

-- DropTable
DROP TABLE `ICDCodes`;

-- CreateTable
CREATE TABLE `icdCodes` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `type` ENUM('MMS', 'TM2') NOT NULL DEFAULT 'MMS',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `icdCodes_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `indexTerms` ADD CONSTRAINT `indexTerms_icdCodeId_fkey` FOREIGN KEY (`icdCodeId`) REFERENCES `icdCodes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
