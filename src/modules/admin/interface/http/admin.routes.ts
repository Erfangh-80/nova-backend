import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

import {
    authMiddleware,
} from "../../../auth/interface/http/auth.middleware.js";

import {
    adminMiddleware,
} from "./admin.middleware.js";

import {
    createPrismaDashboardRepository,
} from "../../infrastructure/persistence/prisma-dashboard.repository.js";

import {
    createGetDashboardStats,
} from "../../application/use-cases/get-dashboard-stats.js";

import {
    createAdminDashboardController,
} from "./admin-dashboard.controller.js";

import {
    createPrismaOrderRepository,
} from "../../../order/infrastructure/persistence/prisma-order.repository.js";

import {
    createAdminOrderController,
} from "../../../order/interface/http/admin-order.controller.js";

const router = Router();

const dashboardRepository =
    createPrismaDashboardRepository(prisma);

const getDashboardStats =
    createGetDashboardStats(dashboardRepository);

const controller =
    createAdminDashboardController(getDashboardStats);

const orderRepository = createPrismaOrderRepository(prisma);

const orderController = createAdminOrderController(
    orderRepository,
);

router.get(
    "/dashboard",
    authMiddleware,
    adminMiddleware,
    controller.getStats,
);

router.patch(
    "/orders/:orderId/status",
    authMiddleware,
    adminMiddleware,
    orderController.updateStatus,
);


export { router as adminRoutes };