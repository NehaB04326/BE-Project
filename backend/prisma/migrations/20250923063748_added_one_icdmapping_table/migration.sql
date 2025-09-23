-- CreateTable
CREATE TABLE `ICDMapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `englishName` VARCHAR(191) NOT NULL,
    `sanskritName` VARCHAR(191) NULL,
    `mmsCode` VARCHAR(191) NULL,
    `mmsTitle` VARCHAR(191) NULL,
    `tm2Code` VARCHAR(191) NULL,
    `tm2Title` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
