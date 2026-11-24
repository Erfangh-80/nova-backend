import type { Request, Response } from "express";

import type { ProductImageRepository } from "../../application/ports/product-image.repository.js";

import { addProductImage } from "../../application/use-cases/add-product-image.js";
import { listProductImages } from "../../application/use-cases/list-product-images.js";
import { getProductImage } from "../../application/use-cases/get-product-image.js";
import { updateProductImage } from "../../application/use-cases/update-product-image.js";
import { setPrimaryProductImage } from "../../application/use-cases/set-primary-product-image.js";
import { deleteProductImage } from "../../application/use-cases/delete-product-image.js";

import {
    addProductImageSchema,
    updateProductImageSchema,
} from "./product-image.schemas.js";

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

export function createProductImageController(
    repository: ProductImageRepository,
) {
    const add = addProductImage(repository);
    const list = listProductImages(repository);
    const get = getProductImage(repository);
    const update = updateProductImage(repository);
    const setPrimary = setPrimaryProductImage(repository);
    const remove = deleteProductImage(repository);

    return {
        async add(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);

            if (!isValidId(productId)) {
                return invalidParam(res);
            }

            const parsed = addProductImageSchema.safeParse(req.body);

            if (!parsed.success) {
                return res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
            }

            const result = await add({
                productId,
                ...parsed.data,
            });

            if (!result.success) {
                return res.status(404).json({
                    error: { code: "PRODUCT_NOT_FOUND" },
                });
            }

            return res.status(201).json({
                data: result.image,
            });
        },

        async list(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);

            if (!isValidId(productId)) {
                return invalidParam(res);
            }

            const images = await list(productId);

            return res.status(200).json({
                data: images,
            });
        },

        async get(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);
            const imageId = getRouteParam(req.params.imageId);

            if (!isValidId(productId) || !isValidId(imageId)) {
                return invalidParam(res);
            }

            const result = await get(productId, imageId);

            if (!result.success) {
                return res.status(404).json({
                    error: { code: "IMAGE_NOT_FOUND" },
                });
            }

            return res.status(200).json({
                data: result.image,
            });
        },

        async update(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);
            const imageId = getRouteParam(req.params.imageId);

            if (!isValidId(productId) || !isValidId(imageId)) {
                return invalidParam(res);
            }

            const parsed = updateProductImageSchema.safeParse(req.body);

            if (!parsed.success) {
                return res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        details: parsed.error.flatten(),
                    },
                });
            }

            const result = await update(productId, imageId, parsed.data);

            if (!result.success) {
                return res.status(404).json({
                    error: { code: "IMAGE_NOT_FOUND" },
                });
            }

            return res.status(200).json({
                data: result.image,
            });
        },

        async setPrimary(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);
            const imageId = getRouteParam(req.params.imageId);

            if (!isValidId(productId) || !isValidId(imageId)) {
                return invalidParam(res);
            }

            const result = await setPrimary(productId, imageId);

            if (!result.success) {
                return res.status(404).json({
                    error: { code: "IMAGE_NOT_FOUND" },
                });
            }

            return res.status(200).json({
                data: result.image,
            });
        },

        async delete(req: Request, res: Response) {
            const productId = getRouteParam(req.params.productId);
            const imageId = getRouteParam(req.params.imageId);

            if (!isValidId(productId) || !isValidId(imageId)) {
                return invalidParam(res);
            }

            const result = await remove(productId, imageId);

            if (!result.success) {
                return res.status(404).json({
                    error: { code: "IMAGE_NOT_FOUND" },
                });
            }

            return res.status(200).json({
                data: {
                    id: imageId,
                    deleted: true,
                },
            });
        },
    };
}
