import type { Request, Response } from "express";

import { prisma } from "../../../../config/prisma/prisma.js";
import { PrismaCartRepository } from "../../infrastructure/persistence/prisma-cart.repository.js";

import { createAddCartItem } from "../../application/use-cases/add-cart-item.js";
import { createGetCart } from "../../application/use-cases/get-cart.js";
import { createUpdateCartItem } from "../../application/use-cases/update-cart-item.js";
import { createRemoveCartItem } from "../../application/use-cases/remove-cart-item.js";
import { createClearCart } from "../../application/use-cases/clear-cart.js";

import {
    addCartItemSchema,
    updateCartItemSchema,
    cartProductIdSchema,
} from "./cart.schemas.js";

const repository = new PrismaCartRepository(prisma);

const addCartItem = createAddCartItem(repository);
const getCart = createGetCart(repository);
const updateCartItem = createUpdateCartItem(repository);
const removeCartItem = createRemoveCartItem(repository);
const clearCart = createClearCart(repository);

const handleCartError = (
    res: Response,
    reason: string,
) => {
    switch (reason) {
        case "PRODUCT_NOT_AVAILABLE":
            return res.status(404).json({
                error: {
                    code: reason,
                    message: "Product is not available.",
                },
            });

        case "INSUFFICIENT_STOCK":
            return res.status(409).json({
                error: {
                    code: reason,
                    message: "Requested quantity exceeds available stock.",
                },
            });

        case "CART_NOT_FOUND":
        case "ITEM_NOT_FOUND":
            return res.status(404).json({
                error: {
                    code: reason,
                    message: "Cart item was not found.",
                },
            });

        default:
            return res.status(500).json({
                error: {
                    code: "INTERNAL_SERVER_ERROR",
                    message: "Something went wrong.",
                },
            });
    }
};

export const getCartController = async (
    req: Request,
    res: Response,
) => {
    const cart = await getCart(req.auth!.id);

    return res.status(200).json({
        data: cart,
    });
};

export const addCartItemController = async (
    req: Request,
    res: Response,
) => {
    const validation = addCartItemSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            error: {
                code: "VALIDATION_ERROR",
                details: validation.error.flatten(),
            },
        });
    }

    const result = await addCartItem({
        userId: req.auth!.id,
        ...validation.data,
    });

    if (!result.success) {
        return handleCartError(res, result.reason);
    }

    return res.status(201).json({
        data: result.cart,
    });
};

export const updateCartItemController = async (
    req: Request,
    res: Response,
) => {
    const params = cartProductIdSchema.safeParse(req.params);
    const body = updateCartItemSchema.safeParse(req.body);

    if (!params.success || !body.success) {
        return res.status(400).json({
            error: {
                code: "VALIDATION_ERROR",
                details: {
                    params: params.success ? undefined : params.error.flatten(),
                    body: body.success ? undefined : body.error.flatten(),
                },
            },
        });
    }

    const result = await updateCartItem({
        userId: req.auth!.id,
        productId: params.data.productId,
        quantity: body.data.quantity,
    });

    if (!result.success) {
        return handleCartError(res, result.reason);
    }

    return res.status(200).json({
        data: result.cart,
    });
};

export const removeCartItemController = async (
    req: Request,
    res: Response,
) => {
    const validation = cartProductIdSchema.safeParse(req.params);

    if (!validation.success) {
        return res.status(400).json({
            error: {
                code: "VALIDATION_ERROR",
                details: validation.error.flatten(),
            },
        });
    }

    const result = await removeCartItem({
        userId: req.auth!.id,
        productId: validation.data.productId,
    });

    if (!result.success) {
        return handleCartError(res, result.reason);
    }

    return res.status(200).json({
        data: result.cart,
    });
};

export const clearCartController = async (
    req: Request,
    res: Response,
) => {
    const cart = await clearCart(req.auth!.id);

    return res.status(200).json({
        data: cart,
    });
};