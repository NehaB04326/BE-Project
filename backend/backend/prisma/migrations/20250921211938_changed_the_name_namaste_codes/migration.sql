/*
  Warnings:

  - You are about to drop the `NamasteCodes` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE `NamasteCodes`;

-- CreateTable
CREATE TABLE `namasteCodes` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `sanskritName` VARCHAR(191) NOT NULL,
    `englishName` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `namasteCodes_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
