import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";
import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import { createPrismaProductImageRepository } from "../../infrastructure/persistence/prisma-product-image.repository.js";
import { createProductImageController } from "./product-image.controller.js";

const router = Router();

const repository = createPrismaProductImageRepository(prisma);
const controller = createProductImageController(repository);

router.get(
    "/products/:productId/images",
    controller.list,
);

router.get(
    "/products/:productId/images/:imageId",
    controller.get,
);

router.post(
    "/products/:productId/images",
    authMiddleware,
    controller.add,
);

router.patch(
    "/products/:productId/images/:imageId",
    authMiddleware,
    controller.update,
);

router.patch(
    "/products/:productId/images/:imageId/primary",
    authMiddleware,
    controller.setPrimary,
);

router.delete(
    "/products/:productId/images/:imageId",
    authMiddleware,
    controller.delete,
);

export { router as productImageRoutes };