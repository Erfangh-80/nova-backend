import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import { createPrismaFavoriteRepository } from "../../infrastructure/persistence/prisma-favorite.repository.js";

import { createFavoriteController } from "./favorite.controller.js";

const router = Router();

const repository = createPrismaFavoriteRepository(prisma);

const controller = createFavoriteController(repository);

router.use(authMiddleware);

router.get("/", controller.list);

router.post("/", controller.add);

router.delete("/:productId", controller.remove);

export { router as favoriteRoutes };