import type { PrismaClient } from "../../../../generated/prisma/client.js";

import type { ProductImage } from "../../domain/entities/product-image.entity.js";

import type {
    AddProductImageData,
    AddProductImageResult,
    DeleteProductImageResult,
    ProductImageRepository,
    SetPrimaryProductImageResult,
    UpdateProductImageData,
    UpdateProductImageResult,
} from "../../application/ports/product-image.repository.js";

export function createPrismaProductImageRepository(
    prisma: PrismaClient,
): ProductImageRepository {
    return {
        async add(
            data: AddProductImageData,
        ): Promise<AddProductImageResult> {
            const product = await prisma.product.findUnique({
                where: { id: data.productId },
                select: { id: true },
            });

            if (!product) {
                return {
                    success: false,
                    reason: "PRODUCT_NOT_FOUND",
                };
            }

            return prisma.$transaction(async (tx) => {
                const imageCount = await tx.productImage.count({
                    where: { productId: data.productId },
                });

                const image = await tx.productImage.create({
                    data: {
                        productId: data.productId,
                        storageKey: data.storageKey,
                        altText: data.altText ?? null,
                        sortOrder: data.sortOrder ?? imageCount,
                        isPrimary: imageCount === 0,
                    },
                });

                return {
                    success: true,
                    image,
                };
            });
        },

        async findById(
            productId: string,
            imageId: string,
        ): Promise<ProductImage | null> {
            return prisma.productImage.findFirst({
                where: {
                    id: imageId,
                    productId,
                },
            });
        },

        async listByProductId(
            productId: string,
        ): Promise<ProductImage[]> {
            return prisma.productImage.findMany({
                where: { productId },
                orderBy: [
                    { sortOrder: "asc" },
                    { createdAt: "asc" },
                ],
            });
        },

        async update(
            productId: string,
            imageId: string,
            data: UpdateProductImageData,
        ): Promise<UpdateProductImageResult> {
            const existing = await prisma.productImage.findFirst({
                where: {
                    id: imageId,
                    productId,
                },
                select: { id: true },
            });

            if (!existing) {
                return {
                    success: false,
                    reason: "IMAGE_NOT_FOUND",
                };
            }

            const image = await prisma.productImage.update({
                where: { id: imageId },
                data,
            });

            return {
                success: true,
                image,
            };
        },

        async setPrimary(
            productId: string,
            imageId: string,
        ): Promise<SetPrimaryProductImageResult> {
            return prisma.$transaction(async (tx) => {
                const existing = await tx.productImage.findFirst({
                    where: {
                        id: imageId,
                        productId,
                    },
                    select: { id: true },
                });

                if (!existing) {
                    return {
                        success: false,
                        reason: "IMAGE_NOT_FOUND",
                    };
                }

                await tx.productImage.updateMany({
                    where: {
                        productId,
                        isPrimary: true,
                    },
                    data: {
                        isPrimary: false,
                    },
                });

                const image = await tx.productImage.update({
                    where: { id: imageId },
                    data: { isPrimary: true },
                });

                return {
                    success: true,
                    image,
                };
            });
        },

        async delete(
            productId: string,
            imageId: string,
        ): Promise<DeleteProductImageResult> {
            return prisma.$transaction(async (tx) => {
                const existing = await tx.productImage.findFirst({
                    where: {
                        id: imageId,
                        productId,
                    },
                });

                if (!existing) {
                    return {
                        success: false,
                        reason: "IMAGE_NOT_FOUND",
                    };
                }

                await tx.productImage.delete({
                    where: { id: imageId },
                });

                if (existing.isPrimary) {
                    const replacement = await tx.productImage.findFirst({
                        where: { productId },
                        orderBy: [
                            { sortOrder: "asc" },
                            { createdAt: "asc" },
                        ],
                        select: { id: true },
                    });

                    if (replacement) {
                        await tx.productImage.update({
                            where: { id: replacement.id },
                            data: { isPrimary: true },
                        });
                    }
                }

                return { success: true };
            });
        },
    };
}