/*
  Warnings:

  - A unique constraint covering the columns `[value,icdCodeId]` on the table `indexTerms` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX `indexTerms_value_icdCodeId_key` ON `indexTerms`(`value`, `icdCodeId`);
