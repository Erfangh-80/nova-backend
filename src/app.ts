import express from "express";
import cookieParser from "cookie-parser";
import type { Express } from "express";
import type { ErrorRequestHandler } from "express";

import healthRouter from "./modules/health/health.routes.js";
import healthDbRoutes from "./modules/health/health-db.routes.js";
import authRoutes from "./modules/auth/interface/http/auth.routes.js";
import { userRoutes } from "./modules/user/interface/http/user.routes.js";
import { productRoutes } from "./modules/products/interface/http/product.routes.js";
import { categoryRoutes } from "./modules/category/interface/http/category.routes.js";
import { productImageRoutes } from "./modules/product-image/interface/http/product-image.routes.js";
import { userSecurityRoutes } from "./modules/user/interface/http/user-security.routes.js";
import { addressRoutes } from "./modules/user/interface/http/address.routes.js";
import { favoriteRoutes } from "./modules/favorite/interface/http/favorite.routes.js";
import { cartRoutes } from "./modules/cart/interface/http/cart.routes.js";
import { adminRoutes } from "./modules/admin/interface/http/admin.routes.js";
import { orderRoutes } from "./modules/order/interface/http/order.routes.js";
import { createDocsRouter } from "./modules/docs/docs.routes.js";

const app: Express = express();

app.use(express.json());
app.use(cookieParser());

app.use(createDocsRouter());

/******** api routes ********/
app.use("/health", healthRouter);
app.use("/health/db", healthDbRoutes);
app.use("/auth", authRoutes);

// user
app.use("/users", userRoutes);
app.use("/users", userSecurityRoutes);
app.use("/users", addressRoutes);

// products
app.use("/products", productRoutes);

// favorites
app.use("/favorites", favoriteRoutes);

// categories
app.use("/categories", categoryRoutes);

// images products
app.use(productImageRoutes);

// cart
app.use("/cart", cartRoutes);

// admin
app.use("/admin", adminRoutes);

// orders
app.use("/orders", orderRoutes);

app.get("/", (_req, res) => {
    res.status(200).json({
        message: "Welcome to NOVA API",
    });
});


const errorHandler: ErrorRequestHandler = (
    error,
    _req,
    res,
    next,
) => {
    console.error("UNHANDLED API ERROR:", error);

    if (res.headersSent) {
        return next(error);
    }

    return res.status(500).json({
        error: {
            code: "INTERNAL_SERVER_ERROR",
            message:
                error instanceof Error
                    ? error.message
                    : "An unexpected error occurred",
        },
    });
};

app.use(errorHandler);

export default app;