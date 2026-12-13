import type {
    NextFunction,
    Request,
    Response,
} from "express";

import type {
    OrderRepository,
} from "../../application/ports/order.repository.js";

import {
    createUpdateOrderStatus,
} from "../../application/use-cases/update-order-status.js";

import {
    adminOrderIdSchema,
    updateOrderStatusSchema,
} from "./admin-order.schemas.js";

export function createAdminOrderController(
    repository: OrderRepository,
) {
    const updateStatus = createUpdateOrderStatus(repository);

    return {
        updateStatus: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const params = adminOrderIdSchema.safeParse(req.params);
            const body = updateOrderStatusSchema.safeParse(req.body);

            if (!params.success || !body.success) {
                res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: {
                            params: params.success
                                ? undefined
                                : params.error.flatten(),
                            body: body.success
                                ? undefined
                                : body.error.flatten(),
                        },
                    },
                });
                return;
            }

            try {
                const result = await updateStatus(
                    params.data.orderId,
                    body.data.status,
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