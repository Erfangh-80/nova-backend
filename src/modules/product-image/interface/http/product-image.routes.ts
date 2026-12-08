import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";
import { adminMiddleware } from "../../../admin/interface/http/admin.middleware.js";

import { createPrismaProductImageRepository } from "../../infrastructure/persistence/prisma-product-image.repository.js";
import { createProductImageController } from "./product-image.controller.js";

const router = Router();

const repository = createPrismaProductImageRepository(prisma);
const controller = createProductImageController(repository);

// Public routes
router.get(
    "/products/:productId/images",
    controller.list,
);

router.get(
    "/products/:productId/images/:imageId",
    controller.get,
);

// Admin-only mutations
router.post(
    "/products/:productId/images",
    authMiddleware,
    adminMiddleware,
    controller.add,
);

router.patch(
    "/products/:productId/images/:imageId",
    authMiddleware,
    adminMiddleware,
    controller.update,
);

router.patch(
    "/products/:productId/images/:imageId/primary",
    authMiddleware,
    adminMiddleware,
    controller.setPrimary,
);

router.delete(
    "/products/:productId/images/:imageId",
    authMiddleware,
    adminMiddleware,
    controller.delete,
);

export { router as productImageRoutes };