import { describe, expect, it, vi } from "vitest";

import type { Product } from "../../../../src/modules/products/domain/entities/product.entity.js";

import type {
    ProductRepository,
} from "../../../../src/modules/products/application/ports/product.repository.js";

import { createProduct } from "../../../../src/modules/products/application/use-cases/create-product.js";
import { getProduct } from "../../../../src/modules/products/application/use-cases/get-product.js";
import { listProducts } from "../../../../src/modules/products/application/use-cases/list-products.js";
import { updateProduct } from "../../../../src/modules/products/application/use-cases/update-product.js";
import { deleteProduct } from "../../../../src/modules/products/application/use-cases/delete-product.js";

const product: Product = {
    id: "product-1",
    name: "Mechanical Keyboard",
    slug: "mechanical-keyboard",
    description: null,
    price: "1250000.00",
    stock: 10,
    status: "DRAFT",
    isActive: true,
    categoryId: "category-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

function setup() {
    const repository: ProductRepository = {
        create: vi.fn(),
        findById: vi.fn(),
        list: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    };

    return { repository };
}

describe("CreateProduct", () => {
    it("creates a product with valid data", async () => {
        const { repository } = setup();

        vi.mocked(repository.create).mockResolvedValue({
            success: true,
            product,
        });

        const execute = createProduct(repository);

        const input = {
            name: "Mechanical Keyboard",
            slug: "mechanical-keyboard",
            description: undefined,
            price: "1250000",
            stock: 10,
            status: "DRAFT" as const,
            isActive: true,
            categoryId: "category-1",
        };

        await expect(execute(input)).resolves.toEqual({
            success: true,
            product,
        });

        expect(repository.create).toHaveBeenCalledWith(input);
    });

    it("rejects non-positive prices before persistence", async () => {
        const { repository } = setup();

        const execute = createProduct(repository);

        await expect(
            execute({
                name: "Keyboard",
                slug: "keyboard",
                price: "0",
                stock: 1,
                status: "DRAFT",
                isActive: true,
                categoryId: "category-1",
            }),
        ).resolves.toEqual({
            success: false,
            reason: "INVALID_PRICE",
        });

        expect(repository.create).not.toHaveBeenCalled();
    });

    it("rejects negative stock before persistence", async () => {
        const { repository } = setup();

        const execute = createProduct(repository);

        await expect(
            execute({
                name: "Keyboard",
                slug: "keyboard",
                price: "100",
                stock: -1,
                status: "DRAFT",
                isActive: true,
                categoryId: "category-1",
            }),
        ).resolves.toEqual({
            success: false,
            reason: "INVALID_STOCK",
        });

        expect(repository.create).not.toHaveBeenCalled();
    });

    it("returns slug and category conflicts", async () => {
        const { repository } = setup();

        const execute = createProduct(repository);

        const input = {
            name: "Keyboard",
            slug: "keyboard",
            price: "100",
            stock: 1,
            status: "DRAFT" as const,
            isActive: true,
            categoryId: "category-1",
        };

        vi.mocked(repository.create).mockResolvedValueOnce({
            success: false,
            reason: "SLUG_ALREADY_EXISTS",
        });

        await expect(execute(input)).resolves.toEqual({
            success: false,
            reason: "SLUG_ALREADY_EXISTS",
        });

        vi.mocked(repository.create).mockResolvedValueOnce({
            success: false,
            reason: "CATEGORY_NOT_FOUND",
        });

        await expect(execute(input)).resolves.toEqual({
            success: false,
            reason: "CATEGORY_NOT_FOUND",
        });
    });
});

describe("GetProduct", () => {
    it("returns a product by id", async () => {
        const { repository } = setup();

        vi.mocked(repository.findById).mockResolvedValue(product);

        await expect(
            getProduct(repository)(product.id),
        ).resolves.toEqual({
            success: true,
            product,
        });
    });

    it("returns PRODUCT_NOT_FOUND", async () => {
        const { repository } = setup();

        vi.mocked(repository.findById).mockResolvedValue(null);

        await expect(
            getProduct(repository)("missing"),
        ).resolves.toEqual({
            success: false,
            reason: "PRODUCT_NOT_FOUND",
        });
    });
});

describe("ListProducts", () => {
    it("returns paginated products and forwards filters", async () => {
        const { repository } = setup();

        const result = {
            items: [product],
            total: 1,
            page: 2,
            limit: 10,
            totalPages: 1,
        };

        vi.mocked(repository.list).mockResolvedValue(result);

        const filters = {
            page: 2,
            limit: 10,
            search: "keyboard",
            status: "PUBLISHED" as const,
            isActive: true,
            categoryId: "category-1",
            sort: "price_asc" as const,
        };

        await expect(
            listProducts(repository)(filters),
        ).resolves.toEqual(result);

        expect(repository.list).toHaveBeenCalledWith(filters);
    });
});

describe("UpdateProduct", () => {
    it("updates provided product fields", async () => {
        const { repository } = setup();

        vi.mocked(repository.update).mockResolvedValue({
            success: true,
            product,
        });

        const data = {
            name: "Updated keyboard",
            stock: 5,
        };

        await expect(
            updateProduct(repository)(product.id, data),
        ).resolves.toEqual({
            success: true,
            product,
        });

        expect(repository.update).toHaveBeenCalledWith(
            product.id,
            data,
        );
    });

    it("validates price and stock", async () => {
        const { repository } = setup();

        const execute = updateProduct(repository);

        await expect(
            execute(product.id, { price: "-1" }),
        ).resolves.toEqual({
            success: false,
            reason: "INVALID_PRICE",
        });

        await expect(
            execute(product.id, { stock: -1 }),
        ).resolves.toEqual({
            success: false,
            reason: "INVALID_STOCK",
        });

        expect(repository.update).not.toHaveBeenCalled();
    });
});

describe("DeleteProduct", () => {
    it("deletes an existing product", async () => {
        const { repository } = setup();

        vi.mocked(repository.delete).mockResolvedValue(true);

        await expect(
            deleteProduct(repository)(product.id),
        ).resolves.toEqual({
            success: true,
        });
    });

    it("returns PRODUCT_NOT_FOUND", async () => {
        const { repository } = setup();

        vi.mocked(repository.delete).mockResolvedValue(false);

        await expect(
            deleteProduct(repository)("missing"),
        ).resolves.toEqual({
            success: false,
            reason: "PRODUCT_NOT_FOUND",
        });
    });
});