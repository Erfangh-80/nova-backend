import type { Category, PrismaClient } from "../../../../generated/prisma/client.js";
import { Prisma } from "../../../../generated/prisma/client.js";


import type {
    CategoryRepository,
    CreateCategoryData,
    CreateCategoryResult,
    ListCategoriesQuery,
    ListCategoriesResult,
    UpdateCategoryData,
    UpdateCategoryResult,
    DeleteCategoryResult,
} from "../../application/ports/category.repository.js";

function toCategory(row: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    createdAt: Date;
    updatedAt: Date;
}): Category {
    return row;
}

function isPrismaError(error: unknown, code: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === code
    );
}

export function createPrismaCategoryRepository(
    prisma: PrismaClient,
): CategoryRepository {
    return {
        async create(
            data: CreateCategoryData,
        ): Promise<CreateCategoryResult> {
            try {
                const category = await prisma.category.create({
                    data,
                });

                return {
                    success: true,
                    category: toCategory(category),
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
                        reason: "PARENT_NOT_FOUND",
                    };
                }

                throw error;
            }
        },

        async findById(id: string): Promise<Category | null> {
            const category = await prisma.category.findUnique({
                where: { id },
            });

            return category ? toCategory(category) : null;
        },

        async findBySlug(slug: string): Promise<Category | null> {
            const category = await prisma.category.findUnique({
                where: { slug },
            });

            return category ? toCategory(category) : null;
        },

        async list(
            query: ListCategoriesQuery,
        ): Promise<ListCategoriesResult> {
            const where: Prisma.CategoryWhereInput = {
                ...(query.parentId !== undefined
                    ? { parentId: query.parentId }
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

            const orderBy: Prisma.CategoryOrderByWithRelationInput =
                query.sort === "name_asc"
                    ? { name: "asc" }
                    : query.sort === "name_desc"
                        ? { name: "desc" }
                        : { createdAt: "desc" };

            const [rows, total] = await Promise.all([
                prisma.category.findMany({
                    where,
                    orderBy,
                    skip: (query.page - 1) * query.limit,
                    take: query.limit,
                }),
                prisma.category.count({ where }),
            ]);

            return {
                items: rows.map(toCategory),
                total,
                page: query.page,
                limit: query.limit,
                totalPages: Math.ceil(total / query.limit),
            };
        },

        async update(
            id: string,
            data: UpdateCategoryData,
        ): Promise<UpdateCategoryResult> {
            try {
                const current = await prisma.category.findUnique({
                    where: { id },
                });

                if (!current) {
                    return {
                        success: false,
                        reason: "CATEGORY_NOT_FOUND",
                    };
                }

                if (data.parentId !== undefined && data.parentId !== null) {
                    if (data.parentId === id) {
                        return {
                            success: false,
                            reason: "CIRCULAR_REFERENCE",
                        };
                    }

                    let ancestorId: string | null = data.parentId;
                    const visited = new Set<string>();

                    while (ancestorId !== null) {
                        if (ancestorId === id || visited.has(ancestorId)) {
                            return {
                                success: false,
                                reason: "CIRCULAR_REFERENCE",
                            };
                        }

                        visited.add(ancestorId);

                        const ancestor: { parentId: string | null } | null = await prisma.category.findUnique({
                            where: { id: ancestorId },
                            select: { parentId: true },
                        });

                        if (!ancestor) {
                            return {
                                success: false,
                                reason: "PARENT_NOT_FOUND",
                            };
                        }

                        ancestorId = ancestor.parentId;
                    }
                }

                const category = await prisma.category.update({
                    where: { id },
                    data,
                });

                return {
                    success: true,
                    category: toCategory(category),
                };
            } catch (error) {
                if (isPrismaError(error, "P2025")) {
                    return {
                        success: false,
                        reason: "CATEGORY_NOT_FOUND",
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
                        reason: "PARENT_NOT_FOUND",
                    };
                }

                throw error;
            }
        },

        async delete(id: string): Promise<DeleteCategoryResult> {
            const category = await prisma.category.findUnique({
                where: { id },
                select: { id: true },
            });

            if (!category) {
                return {
                    success: false,
                    reason: "CATEGORY_NOT_FOUND",
                };
            }

            const [productCount, childrenCount] = await Promise.all([
                prisma.product.count({
                    where: { categoryId: id },
                }),
                prisma.category.count({
                    where: { parentId: id },
                }),
            ]);

            if (productCount > 0) {
                return {
                    success: false,
                    reason: "CATEGORY_HAS_PRODUCTS",
                };
            }

            if (childrenCount > 0) {
                return {
                    success: false,
                    reason: "CATEGORY_HAS_CHILDREN",
                };
            }

            try {
                await prisma.category.delete({
                    where: { id },
                });

                return { success: true };
            } catch (error) {
                if (isPrismaError(error, "P2025")) {
                    return {
                        success: false,
                        reason: "CATEGORY_NOT_FOUND",
                    };
                }

                if (isPrismaError(error, "P2003")) {
                    return {
                        success: false,
                        reason: "CATEGORY_HAS_PRODUCTS",
                    };
                }

                throw error;
            }
        },
    };
}