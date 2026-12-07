import { Router } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";
import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import { createPrismaAddressRepository } from "../../infrastructure/persistence/prisma-address.repository.js";
import { createManageAddresses } from "../../application/use-cases/manage-addresses.js";
import { createAddressController } from "./address.controller.js";

const router = Router();

const repository = createPrismaAddressRepository(prisma);
const service = createManageAddresses(repository);
const controller = createAddressController(service);

router.post("/me/addresses", authMiddleware, controller.create);
router.get("/me/addresses", authMiddleware, controller.list);
router.get("/me/addresses/:addressId", authMiddleware, controller.get);
router.patch("/me/addresses/:addressId", authMiddleware, controller.update);
router.delete("/me/addresses/:addressId", authMiddleware, controller.delete);
router.patch(
    "/me/addresses/:addressId/default",
    authMiddleware,
    controller.setDefault,
);

export { router as addressRoutes };