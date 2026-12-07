import type { PrismaClient } from "../../../../generated/prisma/client.js";
import { Prisma } from "../../../../generated/prisma/client.js";

import type {
    AddFavoriteResult,
    FavoriteRepository,
} from "../../application/ports/favorite.repository.js";

import type { Favorite } from "../../domain/entities/favorite.entity.js";

function isPrismaError(error: unknown, code: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === code
    );
}

function toFavorite(row: {
    id: string;
    userId: string;
    productId: string;
    createdAt: Date;
    product: {
        id: string;
        name: string;
        slug: string;
        description: string | null;
        price: Prisma.Decimal;
        stock: number;
        status: "DRAFT" | "PUBLISHED";
        isActive: boolean;
        categoryId: string;
        createdAt: Date;
        updatedAt: Date;
    };
}): Favorite {
    return {
        id: row.id,
        userId: row.userId,
        productId: row.productId,
        createdAt: row.createdAt,
        product: {
            ...row.product,
            price: row.product.price.toString(),
        },
    };
}

export function createPrismaFavoriteRepository(
    prisma: PrismaClient,
): FavoriteRepository {
    return {
        async add(
            userId: string,
            productId: string,
        ): Promise<AddFavoriteResult> {
            const product = await prisma.product.findUnique({
                where: { id: productId },
                select: { id: true },
            });

            if (!product) {
                return {
                    success: false,
                    reason: "PRODUCT_NOT_FOUND",
                };
            }

            try {
                const favorite = await prisma.favorite.create({
                    data: {
                        userId,
                        productId,
                    },
                    include: {
                        product: true,
                    },
                });

                return {
                    success: true,
                    favorite: toFavorite(favorite),
                };
            } catch (error) {
                if (isPrismaError(error, "P2002")) {
                    return {
                        success: false,
                        reason: "FAVORITE_ALREADY_EXISTS",
                    };
                }

                if (isPrismaError(error, "P2003")) {
                    return {
                        success: false,
                        reason: "PRODUCT_NOT_FOUND",
                    };
                }

                throw error;
            }
        },

        async listByUserId(userId: string): Promise<Favorite[]> {
            const favorites = await prisma.favorite.findMany({
                where: { userId },
                include: {
                    product: true,
                },
                orderBy: {
                    createdAt: "desc",
                },
            });

            return favorites.map(toFavorite);
        },

        async remove(
            userId: string,
            productId: string,
        ): Promise<boolean> {
            const result = await prisma.favorite.deleteMany({
                where: {
                    userId,
                    productId,
                },
            });

            return result.count > 0;
        },
    };
}