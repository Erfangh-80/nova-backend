import { describe, expect, it, vi } from "vitest";

import type { PrismaClient } from "../../../../src/generated/prisma/client.js";

import {
    createPrismaDashboardRepository,
} from "../../../../src/modules/admin/infrastructure/persistence/prisma-dashboard.repository.js";

function setup() {
    const prisma = {
        user: {
            count: vi.fn(),
        },
        product: {
            count: vi.fn(),
        },
        category: {
            count: vi.fn(),
        },
    } as unknown as PrismaClient;

    return { prisma };
}

describe("PrismaDashboardRepository", () => {
    it("returns correct user, product and category statistics", async () => {
        const { prisma } = setup();

        vi.mocked(prisma.user.count)
            .mockResolvedValueOnce(10)
            .mockResolvedValueOnce(8);

        vi.mocked(prisma.product.count)
            .mockResolvedValueOnce(20)
            .mockResolvedValueOnce(15)
            .mockResolvedValueOnce(7)
            .mockResolvedValueOnce(13);

        vi.mocked(prisma.category.count)
            .mockResolvedValueOnce(4);

        const repository = createPrismaDashboardRepository(prisma);

        await expect(repository.getStats()).resolves.toEqual({
            users: {
                total: 10,
                active: 8,
                inactive: 2,
            },
            products: {
                total: 20,
                active: 15,
                inactive: 5,
                draft: 7,
                published: 13,
            },
            categories: {
                total: 4,
            },
        });
    });

    it("counts active users and products using isActive filters", async () => {
        const { prisma } = setup();

        vi.mocked(prisma.user.count)
            .mockResolvedValueOnce(3)
            .mockResolvedValueOnce(2);

        vi.mocked(prisma.product.count)
            .mockResolvedValueOnce(5)
            .mockResolvedValueOnce(4)
            .mockResolvedValueOnce(2)
            .mockResolvedValueOnce(3);

        vi.mocked(prisma.category.count).mockResolvedValueOnce(1);

        const repository = createPrismaDashboardRepository(prisma);

        await repository.getStats();

        expect(prisma.user.count).toHaveBeenNthCalledWith(1);
        expect(prisma.user.count).toHaveBeenNthCalledWith(2, {
            where: { isActive: true },
        });

        expect(prisma.product.count).toHaveBeenNthCalledWith(1);
        expect(prisma.product.count).toHaveBeenNthCalledWith(2, {
            where: { isActive: true },
        });
    });

    it("counts draft and published products by status", async () => {
        const { prisma } = setup();

        vi.mocked(prisma.user.count)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0);

        vi.mocked(prisma.product.count)
            .mockResolvedValueOnce(5)
            .mockResolvedValueOnce(5)
            .mockResolvedValueOnce(2)
            .mockResolvedValueOnce(3);

        vi.mocked(prisma.category.count).mockResolvedValueOnce(0);

        const repository = createPrismaDashboardRepository(prisma);

        await repository.getStats();

        expect(prisma.product.count).toHaveBeenNthCalledWith(3, {
            where: { status: "DRAFT" },
        });

        expect(prisma.product.count).toHaveBeenNthCalledWith(4, {
            where: { status: "PUBLISHED" },
        });
    });

    it("counts all categories", async () => {
        const { prisma } = setup();

        vi.mocked(prisma.user.count)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0);

        vi.mocked(prisma.product.count)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0)
            .mockResolvedValueOnce(0);

        vi.mocked(prisma.category.count).mockResolvedValueOnce(6);

        const repository = createPrismaDashboardRepository(prisma);

        const result = await repository.getStats();

        expect(prisma.category.count).toHaveBeenCalledOnce();
        expect(result.categories.total).toBe(6);
    });

    it("propagates database errors", async () => {
        const { prisma } = setup();

        const error = new Error("Database query failed");

        vi.mocked(prisma.user.count).mockRejectedValueOnce(error);

        const repository = createPrismaDashboardRepository(prisma);

        await expect(repository.getStats()).rejects.toBe(error);
    });
});