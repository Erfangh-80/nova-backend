import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import {
    createPrismaOrderRepository,
} from "../../infrastructure/persistence/prisma-order.repository.js";

import {
    createOrderController,
} from "./order.controller.js";

const router = Router();

const repository = createPrismaOrderRepository(prisma);
const controller = createOrderController(repository);

router.use(authMiddleware);

router.post("/", controller.create);

router.get("/", controller.list);

router.get("/:orderId", controller.get);

router.post("/:orderId/cancel", controller.cancel);

export { router as orderRoutes };