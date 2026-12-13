import type {
    NextFunction,
    Request,
    Response,
} from "express";

import type {
    OrderRepository,
} from "../../application/ports/order.repository.js";

import { createCreateOrder } from "../../application/use-cases/create-order.js";
import { createListOrders } from "../../application/use-cases/list-orders.js";
import { createGetOrder } from "../../application/use-cases/get-order.js";
import { createCancelOrder } from "../../application/use-cases/cancel-order.js";

import {
    createOrderSchema,
    orderIdSchema,
} from "./order.schemas.js";

export function createOrderController(
    repository: OrderRepository,
) {
    const create = createCreateOrder(repository);
    const list = createListOrders(repository);
    const get = createGetOrder(repository);
    const cancel = createCancelOrder(repository);

    return {
        create: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const parsed = createOrderSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
                return;
            }

            try {
                const result = await create({
                    userId: req.auth!.id,
                    addressId: parsed.data.addressId,
                });

                if (!result.success) {
                    const statusCodes = {
                        ADDRESS_NOT_FOUND: 404,
                        CART_NOT_FOUND: 404,
                        CART_EMPTY: 409,
                        PRODUCT_NOT_AVAILABLE: 409,
                        INSUFFICIENT_STOCK: 409,
                    } as const;

                    res.status(statusCodes[result.reason]).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                res.status(201).json({
                    data: result.order,
                });
            } catch (error) {
                next(error);
            }
        },

        list: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            try {
                const orders = await list(req.auth!.id);

                res.status(200).json({
                    data: orders,
                });
            } catch (error) {
                next(error);
            }
        },

        get: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const parsed = orderIdSchema.safeParse(req.params);

            if (!parsed.success) {
                res.status(400).json({
                    error: {
                        code: "INVALID_PARAMETER",
                    },
                });
                return;
            }

            try {
                const order = await get(
                    req.auth!.id,
                    parsed.data.orderId,
                );

                if (!order) {
                    res.status(404).json({
                        error: {
                            code: "ORDER_NOT_FOUND",
                        },
                    });
                    return;
                }

                res.status(200).json({
                    data: order,
                });
            } catch (error) {
                next(error);
            }
        },

        cancel: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const parsed = orderIdSchema.safeParse(req.params);

            if (!parsed.success) {
                res.status(400).json({
                    error: {
                        code: "INVALID_PARAMETER",
                    },
                });
                return;
            }

            try {
                const result = await cancel(
                    req.auth!.id,
                    parsed.data.orderId,
                );

                if (!result.success) {
                    const statusCode =
                        result.reason === "ORDER_NOT_FOUND"
                            ? 404
                            : 409;

                    res.status(statusCode).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                res.status(200).json({
                    data: result.order,
                });
            } catch (error) {
                next(error);
            }
        },
    };
}