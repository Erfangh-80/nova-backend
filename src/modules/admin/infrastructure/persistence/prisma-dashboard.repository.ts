import type { PrismaClient } from "../../../../generated/prisma/client.js";

import type {
    DashboardRepository,
    DashboardStats,
} from "../../application/ports/dashboard.repository.js";

export function createPrismaDashboardRepository(
    prisma: PrismaClient,
): DashboardRepository {
    return {
        async getStats(): Promise<DashboardStats> {
            const [
                totalUsers,
                activeUsers,
                totalProducts,
                activeProducts,
                draftProducts,
                publishedProducts,
                totalCategories,
            ] = await Promise.all([
                prisma.user.count(),

                prisma.user.count({
                    where: {
                        isActive: true,
                    },
                }),

                prisma.product.count(),

                prisma.product.count({
                    where: {
                        isActive: true,
                    },
                }),

                prisma.product.count({
                    where: {
                        status: "DRAFT",
                    },
                }),

                prisma.product.count({
                    where: {
                        status: "PUBLISHED",
                    },
                }),

                prisma.category.count(),
            ]);

            return {
                users: {
                    total: totalUsers,
                    active: activeUsers,
                    inactive: totalUsers - activeUsers,
                },

                products: {
                    total: totalProducts,
                    active: activeProducts,
                    inactive: totalProducts - activeProducts,
                    draft: draftProducts,
                    published: publishedProducts,
                },

                categories: {
                    total: totalCategories,
                },
            };
        },
    };
}