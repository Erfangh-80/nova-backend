import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Category } from "../../../../src/modules/category/domain/entity/category.entity.js";
import type { CategoryRepository } from "../../../../src/modules/category/application/ports/category.repository.js";

import { createCategory } from "../../../../src/modules/category/application/use-case/create-category.js";
import {
    getCategory,
    getCategoryBySlug,
} from "../../../../src/modules/category/application/use-case/get-category.js";
import { listCategories } from "../../../../src/modules/category/application/use-case/list-categories.js";
import { updateCategory } from "../../../../src/modules/category/application/use-case/update-category.js";
import { deleteCategory } from "../../../../src/modules/category/application/use-case/delete-category.js";

const category: Category = {
    id: "category-1",
    name: "Electronics",
    slug: "electronics",
    description: null,
    parentId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
};

function setup() {
    const repository: CategoryRepository = {
        create: vi.fn(),
        findById: vi.fn(),
        findBySlug: vi.fn(),
        list: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    };

    return { repository };
}

describe("CreateCategory", () => {
    it("creates a category", async () => {
        const { repository } = setup();

        vi.mocked(repository.create).mockResolvedValue({
            success: true,
            category,
        });

        await expect(
            createCategory(repository)({
                name: category.name,
                slug: category.slug,
            }),
        ).resolves.toEqual({
            success: true,
            category,
        });
    });

    it("returns duplicate slug error", async () => {
        const { repository } = setup();

        vi.mocked(repository.create).mockResolvedValue({
            success: false,
            reason: "SLUG_ALREADY_EXISTS",
        });

        await expect(
            createCategory(repository)({
                name: category.name,
                slug: category.slug,
            }),
        ).resolves.toEqual({
            success: false,
            reason: "SLUG_ALREADY_EXISTS",
        });
    });

    it("returns parent not found", async () => {
        const { repository } = setup();

        vi.mocked(repository.create).mockResolvedValue({
            success: false,
            reason: "PARENT_NOT_FOUND",
        });

        await expect(
            createCategory(repository)({
                name: "Phones",
                slug: "phones",
                parentId: "missing",
            }),
        ).resolves.toEqual({
            success: false,
            reason: "PARENT_NOT_FOUND",
        });
    });
});

describe("GetCategory", () => {
    it("returns a category by id", async () => {
        const { repository } = setup();

        vi.mocked(repository.findById).mockResolvedValue(category);

        await expect(
            getCategory(repository)(category.id),
        ).resolves.toEqual({
            success: true,
            category,
        });
    });

    it("returns CATEGORY_NOT_FOUND for unknown id", async () => {
        const { repository } = setup();

        vi.mocked(repository.findById).mockResolvedValue(null);

        await expect(
            getCategory(repository)("missing"),
        ).resolves.toEqual({
            success: false,
            reason: "CATEGORY_NOT_FOUND",
        });
    });
});

describe("GetCategoryBySlug", () => {
    it("returns a category by slug", async () => {
        const { repository } = setup();

        vi.mocked(repository.findBySlug).mockResolvedValue(category);

        await expect(
            getCategoryBySlug(repository)(category.slug),
        ).resolves.toEqual({
            success: true,
            category,
        });
    });

    it("returns CATEGORY_NOT_FOUND for unknown slug", async () => {
        const { repository } = setup();

        vi.mocked(repository.findBySlug).mockResolvedValue(null);

        await expect(
            getCategoryBySlug(repository)("missing"),
        ).resolves.toEqual({
            success: false,
            reason: "CATEGORY_NOT_FOUND",
        });
    });
});

describe("ListCategories", () => {
    it("forwards filters and pagination to repository", async () => {
        const { repository } = setup();

        const query = {
            page: 2,
            limit: 10,
            search: "electronics",
            parentId: null,
            sort: "name_asc" as const,
        };

        const result = {
            items: [category],
            total: 1,
            page: 2,
            limit: 10,
            totalPages: 1,
        };

        vi.mocked(repository.list).mockResolvedValue(result);

        await expect(
            listCategories(repository)(query),
        ).resolves.toEqual(result);

        expect(repository.list).toHaveBeenCalledWith(query);
    });
});

describe("UpdateCategory", () => {
    it("updates a category", async () => {
        const { repository } = setup();

        vi.mocked(repository.update).mockResolvedValue({
            success: true,
            category,
        });

        const data = { name: "Updated Electronics" };

        await expect(
            updateCategory(repository)(category.id, data),
        ).resolves.toEqual({
            success: true,
            category,
        });

        expect(repository.update).toHaveBeenCalledWith(
            category.id,
            data,
        );
    });

    it("returns circular reference error", async () => {
        const { repository } = setup();

        vi.mocked(repository.update).mockResolvedValue({
            success: false,
            reason: "CIRCULAR_REFERENCE",
        });

        await expect(
            updateCategory(repository)(category.id, {
                parentId: category.id,
            }),
        ).resolves.toEqual({
            success: false,
            reason: "CIRCULAR_REFERENCE",
        });
    });
});

describe("DeleteCategory", () => {
    it("deletes an empty category", async () => {
        const { repository } = setup();

        vi.mocked(repository.delete).mockResolvedValue({
            success: true,
        });

        await expect(
            deleteCategory(repository)(category.id),
        ).resolves.toEqual({
            success: true,
        });
    });

    it("does not delete a category containing products", async () => {
        const { repository } = setup();

        vi.mocked(repository.delete).mockResolvedValue({
            success: false,
            reason: "CATEGORY_HAS_PRODUCTS",
        });

        await expect(
            deleteCategory(repository)(category.id),
        ).resolves.toEqual({
            success: false,
            reason: "CATEGORY_HAS_PRODUCTS",
        });
    });

    it("does not delete a category containing children", async () => {
        const { repository } = setup();

        vi.mocked(repository.delete).mockResolvedValue({
            success: false,
            reason: "CATEGORY_HAS_CHILDREN",
        });

        await expect(
            deleteCategory(repository)(category.id),
        ).resolves.toEqual({
            success: false,
            reason: "CATEGORY_HAS_CHILDREN",
        });
    });
});