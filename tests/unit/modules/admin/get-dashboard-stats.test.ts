import { describe, expect, it, vi } from "vitest";

import type {
    DashboardRepository,
    DashboardStats,
} from "../../../../src/modules/admin/application/ports/dashboard.repository.js";

import {
    createGetDashboardStats,
} from "../../../../src/modules/admin/application/use-cases/get-dashboard-stats.js";

const stats: DashboardStats = {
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
};

describe("GetDashboardStats", () => {
    it("returns dashboard statistics from the repository", async () => {
        const repository: DashboardRepository = {
            getStats: vi.fn().mockResolvedValue(stats),
        };

        const execute = createGetDashboardStats(repository);

        await expect(execute()).resolves.toEqual(stats);

        expect(repository.getStats).toHaveBeenCalledOnce();
    });

    it("propagates repository errors", async () => {
        const error = new Error("Database connection failed");

        const repository: DashboardRepository = {
            getStats: vi.fn().mockRejectedValue(error),
        };

        const execute = createGetDashboardStats(repository);

        await expect(execute()).rejects.toBe(error);

        expect(repository.getStats).toHaveBeenCalledOnce();
    });

    it("returns user statistics", async () => {
        const repository: DashboardRepository = {
            getStats: vi.fn().mockResolvedValue(stats),
        };

        const result = await createGetDashboardStats(repository)();

        expect(result.users).toEqual({
            total: 10,
            active: 8,
            inactive: 2,
        });
    });

    it("returns product statistics", async () => {
        const repository: DashboardRepository = {
            getStats: vi.fn().mockResolvedValue(stats),
        };

        const result = await createGetDashboardStats(repository)();

        expect(result.products).toEqual({
            total: 20,
            active: 15,
            inactive: 5,
            draft: 7,
            published: 13,
        });
    });

    it("returns category statistics", async () => {
        const repository: DashboardRepository = {
            getStats: vi.fn().mockResolvedValue(stats),
        };

        const result = await createGetDashboardStats(repository)();

        expect(result.categories).toEqual({
            total: 4,
        });
    });
});