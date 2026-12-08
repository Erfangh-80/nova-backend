import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";
import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";
import { adminMiddleware } from "../../../admin/interface/http/admin.middleware.js";

import { createPrismaCategoryRepository } from "../../infrastructure/persistence/prisma-category.repository.js";

import { createCategory } from "../../application/use-case/create-category.js";
import {
    getCategory,
    getCategoryBySlug,
} from "../../application/use-case/get-category.js";
import { listCategories } from "../../application/use-case/list-categories.js";
import { updateCategory } from "../../application/use-case/update-category.js";
import { deleteCategory } from "../../application/use-case/delete-category.js";

import { createCategoryController } from "./category.controller.js";

const router = Router();

const repository = createPrismaCategoryRepository(prisma);

const controller = createCategoryController(
    createCategory(repository),
    getCategory(repository),
    getCategoryBySlug(repository),
    listCategories(repository),
    updateCategory(repository),
    deleteCategory(repository),
);

// Public routes
router.get("/", controller.list);
router.get("/slug/:slug", controller.getBySlug);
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

export { router as categoryRoutes };