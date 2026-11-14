import type { PrismaClient } from "../../../../generated/prisma/client.js";
import { Prisma } from "../../../../generated/prisma/client.js";

import type {
    CreateProductData,
    CreateProductResult,
    ListProductsQuery,
    ListProductsResult,
    ProductRepository,
    UpdateProductData,
    UpdateProductResult,
} from "../../application/ports/product.repository.js";

import type { Product } from "../../domain/entities/product.entity.js";

function toProduct(row: {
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
}): Product {
    return {
        ...row,
        price: row.price.toString(),
    };
}

function isPrismaError(error: unknown, code: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === code
    );
}

export function createPrismaProductRepository(
    prisma: PrismaClient,
): ProductRepository {
    return {
        async create(
            data: CreateProductData,
        ): Promise<CreateProductResult> {
            try {
                const product = await prisma.product.create({
                    data: {
                        ...data,
                        price: new Prisma.Decimal(data.price),
                    },
                });

                return {
                    success: true,
                    product: toProduct(product),
                };
            } catch (error) {
                if (isPrismaError(error, "P2002")) {
                    return {
                        success: false,
                        reason: "SLUG_ALREADY_EXISTS",
                    };
                }

                if (isPrismaError(error, "P2003")) {
                    return {
                        success: false,
                        reason: "CATEGORY_NOT_FOUND",
                    };
                }

                throw error;
            }
        },

        async findById(id: string): Promise<Product | null> {
            const product = await prisma.product.findUnique({
                where: { id },
            });

            return product ? toProduct(product) : null;
        },

        async list(
            query: ListProductsQuery,
        ): Promise<ListProductsResult> {
            const where: Prisma.ProductWhereInput = {
                ...(query.categoryId
                    ? { categoryId: query.categoryId }
                    : {}),

                ...(query.status
                    ? { status: query.status }
                    : {}),

                ...(query.isActive !== undefined
                    ? { isActive: query.isActive }
                    : {}),

                ...(query.search
                    ? {
                        OR: [
                            {
                                name: {
                                    contains: query.search,
                                    mode: "insensitive",
                                },
                            },
                            {
                                description: {
                                    contains: query.search,
                                    mode: "insensitive",
                                },
                            },
                        ],
                    }
                    : {}),
            };

            const orderBy: Prisma.ProductOrderByWithRelationInput =
                query.sort === "price_asc"
                    ? { price: "asc" }
                    : query.sort === "price_desc"
                        ? { price: "desc" }
                        : { createdAt: "desc" };

            const [rows, total] = await Promise.all([
                prisma.product.findMany({
                    where,
                    orderBy,
                    skip: (query.page - 1) * query.limit,
                    take: query.limit,
                }),

                prisma.product.count({ where }),
            ]);

            return {
                items: rows.map(toProduct),
                total,
                page: query.page,
                limit: query.limit,
                totalPages: Math.ceil(total / query.limit),
            };
        },

        async update(
            id: string,
            data: UpdateProductData,
        ): Promise<UpdateProductResult> {
            try {
                const product = await prisma.product.update({
                    where: { id },

                    data: {
                        ...data,

                        ...(data.price !== undefined
                            ? {
                                price: new Prisma.Decimal(data.price),
                            }
                            : {}),
                    },
                });

                return {
                    success: true,
                    product: toProduct(product),
                };
            } catch (error) {
                if (isPrismaError(error, "P2025")) {
                    return {
                        success: false,
                        reason: "PRODUCT_NOT_FOUND",
                    };
                }

                if (isPrismaError(error, "P2002")) {
                    return {
                        success: false,
                        reason: "SLUG_ALREADY_EXISTS",
                    };
                }

                if (isPrismaError(error, "P2003")) {
                    return {
                        success: false,
                        reason: "CATEGORY_NOT_FOUND",
                    };
                }

                throw error;
            }
        },

        async delete(id: string): Promise<boolean> {
            try {
                await prisma.product.delete({
                    where: { id },
                });

                return true;
            } catch (error) {
                if (isPrismaError(error, "P2025")) {
                    return false;
                }

                throw error;
            }
        },
    };
}