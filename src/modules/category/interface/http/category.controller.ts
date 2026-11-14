import type { NextFunction, Request, Response } from "express";

import {
    createCategorySchema,
    listCategoriesQuerySchema,
    updateCategorySchema,
} from "./category.schemas.js";

import { createCategory } from "../../application/use-case/create-category.js";
import {
    getCategory,
    getCategoryBySlug,
} from "../../application/use-case/get-category.js";
import { listCategories } from "../../application/use-case/list-categories.js";
import { updateCategory } from "../../application/use-case/update-category.js";
import { deleteCategory } from "../../application/use-case/delete-category.js";

function getRouteParam(value: string | string[] | undefined): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value[0] ?? "";
    return "";
}

export function createCategoryController(
    create: ReturnType<typeof createCategory>,
    get: ReturnType<typeof getCategory>,
    getBySlug: ReturnType<typeof getCategoryBySlug>,
    list: ReturnType<typeof listCategories>,
    update: ReturnType<typeof updateCategory>,
    remove: ReturnType<typeof deleteCategory>,
) {
    return {
        create: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const parsed = createCategorySchema.safeParse(req.body);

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
                        result.reason === "PARENT_NOT_FOUND" ? 404 : 409;

                    res.status(status).json({
                        error: { code: result.reason },
                    });
                    return;
                }

                res.status(201).json({ data: result.category });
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
                const id = getRouteParam(req.params.id);

                if (!id) {
                    res.status(400).json({
                        error: { code: "INVALID_CATEGORY_ID" },
                    });
                    return;
                }

                const result = await get(id);

                if (!result.success) {
                    res.status(404).json({
                        error: { code: result.reason },
                    });
                    return;
                }

                res.status(200).json({ data: result.category });
            } catch (error) {
                next(error);
            }
        },

        getBySlug: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const slug = getRouteParam(req.params.slug);

                if (!slug) {
                    res.status(400).json({
                        error: { code: "INVALID_CATEGORY_SLUG" },
                    });
                    return;
                }

                const result = await getBySlug(slug);

                if (!result.success) {
                    res.status(404).json({
                        error: { code: result.reason },
                    });
                    return;
                }

                res.status(200).json({ data: result.category });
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
                const parsed = listCategoriesQuerySchema.safeParse(req.query);

                if (!parsed.success) {
                    res.status(400).json({
                        error: {
                            code: "VALIDATION_ERROR",
                            details: parsed.error.flatten().fieldErrors,
                        },
                    });
                    return;
                }

                const result = await list(parsed.data);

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
                const id = getRouteParam(req.params.id);

                if (!id) {
                    res.status(400).json({
                        error: { code: "INVALID_CATEGORY_ID" },
                    });
                    return;
                }

                const parsed = updateCategorySchema.safeParse(req.body);

                if (!parsed.success) {
                    res.status(400).json({
                        error: {
                            code: "VALIDATION_ERROR",
                            details: parsed.error.flatten().fieldErrors,
                        },
                    });
                    return;
                }

                const result = await update(id, parsed.data);

                if (!result.success) {
                    const status =
                        result.reason === "CATEGORY_NOT_FOUND" ||
                            result.reason === "PARENT_NOT_FOUND"
                            ? 404
                            : result.reason === "SLUG_ALREADY_EXISTS"
                                ? 409
                                : 400;

                    res.status(status).json({
                        error: { code: result.reason },
                    });
                    return;
                }

                res.status(200).json({ data: result.category });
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
                const id = getRouteParam(req.params.id);

                if (!id) {
                    res.status(400).json({
                        error: { code: "INVALID_CATEGORY_ID" },
                    });
                    return;
                }

                const result = await remove(id);

                if (!result.success) {
                    const status =
                        result.reason === "CATEGORY_NOT_FOUND" ? 404 : 409;

                    res.status(status).json({
                        error: { code: result.reason },
                    });
                    return;
                }

                res.status(200).json({
                    data: { id, deleted: true },
                });
            } catch (error) {
                next(error);
            }
        },
    };
}