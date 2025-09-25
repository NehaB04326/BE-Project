/*
  Warnings:

  - A unique constraint covering the columns `[mmsCode]` on the table `ICDMapping` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tm2Code]` on the table `ICDMapping` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX `ICDMapping_mmsCode_key` ON `ICDMapping`(`mmsCode`);

-- CreateIndex
CREATE UNIQUE INDEX `ICDMapping_tm2Code_key` ON `ICDMapping`(`tm2Code`);
