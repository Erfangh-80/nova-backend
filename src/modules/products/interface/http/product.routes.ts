import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";
import { adminMiddleware } from "../../../admin/interface/http/admin.middleware.js";

import { createPrismaProductRepository } from "../../infrastructure/persistence/prisma-product.repository.js";

import { createProduct } from "../../application/use-cases/create-product.js";
import { getProduct } from "../../application/use-cases/get-product.js";
import { listProducts } from "../../application/use-cases/list-products.js";
import { updateProduct } from "../../application/use-cases/update-product.js";
import { deleteProduct } from "../../application/use-cases/delete-product.js";

import { createProductController } from "./product.controller.js";

const router = Router();

const repository = createPrismaProductRepository(prisma);

const controller = createProductController(
    createProduct(repository),
    getProduct(repository),
    listProducts(repository),
    updateProduct(repository),
    deleteProduct(repository),
);

// Public routes
router.get("/", controller.list);
router.get("/:id", controller.get);

// Admin-only mutations
router.post(
    "/",
    authMiddleware,
    adminMiddleware,
    controller.create,
);

router.patch(
    "/:id",
    authMiddleware,
    adminMiddleware,
    controller.update,
);

router.delete(
    "/:id",
    authMiddleware,
    adminMiddleware,
    controller.delete,
);

export { router as productRoutes };