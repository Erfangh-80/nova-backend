import type { Request, Response } from "express";

import type { FavoriteRepository } from "../../application/ports/favorite.repository.js";

import { addFavorite } from "../../application/use-cases/add-favorite.js";
import { listFavorites } from "../../application/use-cases/list-favorites.js";
import { removeFavorite } from "../../application/use-cases/remove-favorite.js";

import { addFavoriteSchema } from "./favorite.schemas.js";

function getRouteParam(value: string | string[] | undefined): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value[0] ?? "";
    return "";
}

function isValidId(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function invalidParam(res: Response) {
    return res.status(400).json({
        error: {
            code: "INVALID_PARAMETER",
        },
    });
}

export function createFavoriteController(
    repository: FavoriteRepository,
) {
    const add = addFavorite(repository);
    const list = listFavorites(repository);
    const remove = removeFavorite(repository);

    return {
        async add(req: Request, res: Response) {
            const parsed = addFavoriteSchema.safeParse(req.body);

            if (!parsed.success) {
                return res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
            }

            const result = await add(
                req.auth!.id,
                parsed.data.productId,
            );

            if (!result.success) {
                if (result.reason === "PRODUCT_NOT_FOUND") {
                    return res.status(404).json({
                        error: {
                            code: "PRODUCT_NOT_FOUND",
                        },
                    });
                }

                return res.status(409).json({
                    error: {
                        code: "FAVORITE_ALREADY_EXISTS",
                    },
                });
            }

            return res.status(201).json({
                data: result.favorite,
            });
        },

        async list(req: Request, res: Response) {
            const favorites = await list(req.auth!.id);

            return res.status(200).json({
                data: favorites,
            });
        },

        async remove(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);

            if (!isValidId(productId)) {
                return invalidParam(res);
            }

            const deleted = await remove(
                req.auth!.id,
                productId,
            );

            if (!deleted) {
                return res.status(404).json({
                    error: {
                        code: "FAVORITE_NOT_FOUND",
                    },
                });
            }

            return res.status(200).json({
                data: {
                    productId,
                    deleted: true,
                },
            });
        },
    };
}