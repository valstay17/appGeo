-- CreateTable
CREATE TABLE `Marcador` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `photos` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `streetNumber` VARCHAR(191) NULL,
    `poste` VARCHAR(191) NULL,
    `lum` VARCHAR(191) NULL,
    `marca` VARCHAR(191) NULL,
    `accion` VARCHAR(191) NULL,
    `observaciones` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
