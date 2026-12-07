import { describe, expect, it, vi } from "vitest";

import type { Favorite } from "../../../../src/modules/favorite/domain/entities/favorite.entity.js";

import type {
    FavoriteRepository,
} from "../../../../src/modules/favorite/application/ports/favorite.repository.js";

import { addFavorite } from "../../../../src/modules/favorite/application/use-cases/add-favorite.js";
import { listFavorites } from "../../../../src/modules/favorite/application/use-cases/list-favorites.js";
import { removeFavorite } from "../../../../src/modules/favorite/application/use-cases/remove-favorite.js";

const favorite: Favorite = {
    id: "favorite-1",
    userId: "user-1",
    productId: "product-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    product: {
        id: "product-1",
        name: "Mechanical Keyboard",
        slug: "mechanical-keyboard",
        description: null,
        price: "1250000",
        stock: 10,
        status: "PUBLISHED",
        isActive: true,
        categoryId: "category-1",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    },
};

function setup() {
    const repository: FavoriteRepository = {
        add: vi.fn(),
        listByUserId: vi.fn(),
        remove: vi.fn(),
    };

    return { repository };
}

describe("AddFavorite", () => {
    it("adds a product to user's favorites", async () => {
        const { repository } = setup();

        vi.mocked(repository.add).mockResolvedValue({
            success: true,
            favorite,
        });

        const execute = addFavorite(repository);

        await expect(
            execute("user-1", "product-1"),
        ).resolves.toEqual({
            success: true,
            favorite,
        });

        expect(repository.add).toHaveBeenCalledWith(
            "user-1",
            "product-1",
        );
    });

    it("returns PRODUCT_NOT_FOUND", async () => {
        const { repository } = setup();

        vi.mocked(repository.add).mockResolvedValue({
            success: false,
            reason: "PRODUCT_NOT_FOUND",
        });

        await expect(
            addFavorite(repository)("user-1", "missing-product"),
        ).resolves.toEqual({
            success: false,
            reason: "PRODUCT_NOT_FOUND",
        });
    });

    it("returns FAVORITE_ALREADY_EXISTS", async () => {
        const { repository } = setup();

        vi.mocked(repository.add).mockResolvedValue({
            success: false,
            reason: "FAVORITE_ALREADY_EXISTS",
        });

        await expect(
            addFavorite(repository)("user-1", "product-1"),
        ).resolves.toEqual({
            success: false,
            reason: "FAVORITE_ALREADY_EXISTS",
        });
    });
});

describe("ListFavorites", () => {
    it("returns only favorites belonging to the requested user", async () => {
        const { repository } = setup();

        vi.mocked(repository.listByUserId).mockResolvedValue([
            favorite,
        ]);

        await expect(
            listFavorites(repository)("user-1"),
        ).resolves.toEqual([
            favorite,
        ]);

        expect(repository.listByUserId).toHaveBeenCalledWith(
            "user-1",
        );
    });

    it("returns an empty array when the user has no favorites", async () => {
        const { repository } = setup();

        vi.mocked(repository.listByUserId).mockResolvedValue([]);

        await expect(
            listFavorites(repository)("user-1"),
        ).resolves.toEqual([]);
    });
});

describe("RemoveFavorite", () => {
    it("removes a favorite belonging to the user", async () => {
        const { repository } = setup();

        vi.mocked(repository.remove).mockResolvedValue(true);

        await expect(
            removeFavorite(repository)("user-1", "product-1"),
        ).resolves.toBe(true);

        expect(repository.remove).toHaveBeenCalledWith(
            "user-1",
            "product-1",
        );
    });

    it("returns false when the favorite does not exist", async () => {
        const { repository } = setup();

        vi.mocked(repository.remove).mockResolvedValue(false);

        await expect(
            removeFavorite(repository)("user-1", "product-1"),
        ).resolves.toBe(false);
    });
});