import type {
    NextFunction,
    Request,
    Response,
} from "express";

import {
    createProductSchema,
    listProductsQuerySchema,
    updateProductSchema,
} from "./product.schemas.js";

import { createProduct } from "../../application/use-cases/create-product.js";
import { getProduct } from "../../application/use-cases/get-product.js";
import { listProducts } from "../../application/use-cases/list-products.js";
import { updateProduct } from "../../application/use-cases/update-product.js";
import { deleteProduct } from "../../application/use-cases/delete-product.js";

function getRouteParam(value: string | string[] | undefined): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value[0] ?? "";
    return "";
}

export function createProductController(
    create: ReturnType<typeof createProduct>,
    get: ReturnType<typeof getProduct>,
    list: ReturnType<typeof listProducts>,
    update: ReturnType<typeof updateProduct>,
    remove: ReturnType<typeof deleteProduct>,
) {
    return {
        create: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const parsed = createProductSchema.safeParse(req.body);

                if (!parsed.success) {
                    res.status(400).json({
                        error: {
                            code: "VALIDATION_ERROR",
                            details: parsed.error.flatten().fieldErrors,
                        },
                    });
                    return;
                }

                const result = await create(parsed.data);

                if (!result.success) {
                    const status =
                        result.reason === "CATEGORY_NOT_FOUND"
                            ? 404
                            : result.reason === "SLUG_ALREADY_EXISTS"
                                ? 409
                                : 400;

                    res.status(status).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                res.status(201).json({
                    data: result.product,
                });
            } catch (error) {
                next(error);
            }
        },

        get: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const result = await get(getRouteParam(req.params.id));

                if (!result.success) {
                    res.status(404).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                if (
                    result.product.status !== "PUBLISHED" ||
                    !result.product.isActive
                ) {
                    res.status(404).json({
                        error: {
                            code: "PRODUCT_NOT_FOUND",
                        },
                    });
                    return;
                }

                res.status(200).json({
                    data: result.product,
                });
            } catch (error) {
                next(error);
            }
        },

        list: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const parsed = listProductsQuerySchema.safeParse(
                    req.query,
                );

                if (!parsed.success) {
                    res.status(400).json({
                        error: {
                            code: "VALIDATION_ERROR",
                            details: parsed.error.flatten().fieldErrors,
                        },
                    });
                    return;
                }

                const query = {
                    ...parsed.data,
                    status: "PUBLISHED" as const,
                    isActive: true,
                };

                const result = await list(query);

                res.status(200).json({
                    data: result.items,

                    meta: {
                        page: result.page,
                        limit: result.limit,
                        total: result.total,
                        totalPages: result.totalPages,
                    },
                });
            } catch (error) {
                next(error);
            }
        },

        update: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const parsed = updateProductSchema.safeParse(
                    req.body,
                );

                if (!parsed.success) {
                    res.status(400).json({
                        error: {
                            code: "VALIDATION_ERROR",
                            details: parsed.error.flatten().fieldErrors,
                        },
                    });
                    return;
                }

                const result = await update(
                    getRouteParam(req.params.id),
                    parsed.data,
                );

                if (!result.success) {
                    const status =
                        result.reason === "PRODUCT_NOT_FOUND" ||
                            result.reason === "CATEGORY_NOT_FOUND"
                            ? 404
                            : result.reason === "SLUG_ALREADY_EXISTS"
                                ? 409
                                : 400;

                    res.status(status).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                res.status(200).json({
                    data: result.product,
                });
            } catch (error) {
                next(error);
            }
        },

        delete: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const result = await remove(getRouteParam(req.params.id));

                if (!result.success) {
                    res.status(404).json({
                        error: {
                            code: result.reason,
                        },
                    });
                    return;
                }

                res.status(200).json({
                    data: {
                        id: req.params.id,
                        deleted: true,
                    },
                });
            } catch (error) {
                next(error);
            }
        },
    };
}