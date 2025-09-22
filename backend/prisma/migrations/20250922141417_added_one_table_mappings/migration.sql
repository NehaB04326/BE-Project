-- CreateTable
CREATE TABLE `Mapping` (
    `id` VARCHAR(191) NOT NULL,
    `icdCodeId` VARCHAR(191) NOT NULL,
    `namasteCodeId` VARCHAR(191) NOT NULL,
    `icdCodeValue` VARCHAR(191) NOT NULL,
    `icdType` ENUM('MMS', 'TM2') NOT NULL,
    `namasteCodeVal` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Mapping_icdCodeId_namasteCodeId_key`(`icdCodeId`, `namasteCodeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Mapping` ADD CONSTRAINT `Mapping_icdCodeId_fkey` FOREIGN KEY (`icdCodeId`) REFERENCES `icdCodes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Mapping` ADD CONSTRAINT `Mapping_namasteCodeId_fkey` FOREIGN KEY (`namasteCodeId`) REFERENCES `namasteCodes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
