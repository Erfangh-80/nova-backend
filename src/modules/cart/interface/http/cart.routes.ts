import { Router } from "express";

import { authMiddleware } from "../../../auth/interface/http/auth.middleware.js";

import {
    getCartController,
    addCartItemController,
    updateCartItemController,
    removeCartItemController,
    clearCartController,
} from "./cart.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/", getCartController);

router.post("/items", addCartItemController);

router.patch("/items/:productId", updateCartItemController);

router.delete("/items/:productId", removeCartItemController);

router.delete("/", clearCartController);

export { router as cartRoutes };