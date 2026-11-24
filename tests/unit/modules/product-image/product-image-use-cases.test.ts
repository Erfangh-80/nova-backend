import { describe, it, expect, vi } from "vitest";

import type { ProductImage } from "../../../../src/modules/product-image/domain/entities/product-image.entity.js";
import type { ProductImageRepository } from "../../../../src/modules/product-image/application/ports/product-image.repository.js";

import { addProductImage } from "../../../../src/modules/product-image/application/use-cases/add-product-image.js";
import { listProductImages } from "../../../../src/modules/product-image/application/use-cases/list-product-images.js";
import { getProductImage } from "../../../../src/modules/product-image/application/use-cases/get-product-image.js";
import { updateProductImage } from "../../../../src/modules/product-image/application/use-cases/update-product-image.js";
import { setPrimaryProductImage } from "../../../../src/modules/product-image/application/use-cases/set-primary-product-image.js";
import { deleteProductImage } from "../../../../src/modules/product-image/application/use-cases/delete-product-image.js";

const productId = "00000000-0000-4000-8000-000000000001";
const imageId = "00000000-0000-4000-8000-000000000002";

const image: ProductImage = {
    id: imageId,
    productId,
    storageKey: "products/image-1.webp",
    altText: "Product image",
    sortOrder: 0,
    isPrimary: true,
    createdAt: new Date(),
};

function createRepositoryStub() {
    return {
        add: vi.fn<ProductImageRepository["add"]>(),
        findById: vi.fn<ProductImageRepository["findById"]>(),
        listByProductId: vi.fn<ProductImageRepository["listByProductId"]>(),
        update: vi.fn<ProductImageRepository["update"]>(),
        setPrimary: vi.fn<ProductImageRepository["setPrimary"]>(),
        delete: vi.fn<ProductImageRepository["delete"]>(),
    } satisfies ProductImageRepository;
}

describe("Product Image Use Cases", () => {
    describe("addProductImage", () => {
        it("adds an image to a product", async () => {
            const repository = createRepositoryStub();

            repository.add.mockResolvedValue({
                success: true,
                image,
            });

            const execute = addProductImage(repository);

            const result = await execute({
                productId,
                storageKey: image.storageKey,
            });

            expect(repository.add).toHaveBeenCalledWith({
                productId,
                storageKey: image.storageKey,
            });

            expect(result).toEqual({
                success: true,
                image,
            });
        });

        it("returns PRODUCT_NOT_FOUND when product does not exist", async () => {
            const repository = createRepositoryStub();

            repository.add.mockResolvedValue({
                success: false,
                reason: "PRODUCT_NOT_FOUND",
            });

            const result = await addProductImage(repository)({
                productId,
                storageKey: image.storageKey,
            });

            expect(result).toEqual({
                success: false,
                reason: "PRODUCT_NOT_FOUND",
            });
        });
    });

    describe("listProductImages", () => {
        it("returns all images of a product", async () => {
            const repository = createRepositoryStub();

            repository.listByProductId.mockResolvedValue([image]);

            const result = await listProductImages(repository)(productId);

            expect(repository.listByProductId).toHaveBeenCalledWith(productId);
            expect(result).toEqual([image]);
        });
    });

    describe("getProductImage", () => {
        it("returns an image", async () => {
            const repository = createRepositoryStub();

            repository.findById.mockResolvedValue(image);

            const result = await getProductImage(repository)(
                productId,
                imageId,
            );

            expect(result).toEqual({
                success: true,
                image,
            });
        });

        it("returns IMAGE_NOT_FOUND when image does not exist", async () => {
            const repository = createRepositoryStub();

            repository.findById.mockResolvedValue(null);

            const result = await getProductImage(repository)(
                productId,
                imageId,
            );

            expect(result).toEqual({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });
        });
    });

    describe("updateProductImage", () => {
        it("updates image metadata", async () => {
            const repository = createRepositoryStub();

            repository.update.mockResolvedValue({
                success: true,
                image: {
                    ...image,
                    altText: "Updated image",
                },
            });

            const result = await updateProductImage(repository)(
                productId,
                imageId,
                { altText: "Updated image" },
            );

            expect(repository.update).toHaveBeenCalledWith(
                productId,
                imageId,
                { altText: "Updated image" },
            );

            expect(result.success).toBe(true);
        });

        it("returns IMAGE_NOT_FOUND when image does not exist", async () => {
            const repository = createRepositoryStub();

            repository.update.mockResolvedValue({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });

            const result = await updateProductImage(repository)(
                productId,
                imageId,
                { sortOrder: 2 },
            );

            expect(result).toEqual({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });
        });
    });

    describe("setPrimaryProductImage", () => {
        it("sets an image as primary", async () => {
            const repository = createRepositoryStub();

            repository.setPrimary.mockResolvedValue({
                success: true,
                image,
            });

            const result = await setPrimaryProductImage(repository)(
                productId,
                imageId,
            );

            expect(repository.setPrimary).toHaveBeenCalledWith(
                productId,
                imageId,
            );

            expect(result.success).toBe(true);
        });

        it("returns IMAGE_NOT_FOUND when image does not exist", async () => {
            const repository = createRepositoryStub();

            repository.setPrimary.mockResolvedValue({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });

            const result = await setPrimaryProductImage(repository)(
                productId,
                imageId,
            );

            expect(result).toEqual({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });
        });
    });

    describe("deleteProductImage", () => {
        it("deletes an image", async () => {
            const repository = createRepositoryStub();

            repository.delete.mockResolvedValue({
                success: true,
            });

            const result = await deleteProductImage(repository)(
                productId,
                imageId,
            );

            expect(repository.delete).toHaveBeenCalledWith(
                productId,
                imageId,
            );

            expect(result).toEqual({ success: true });
        });

        it("returns IMAGE_NOT_FOUND when image does not exist", async () => {
            const repository = createRepositoryStub();

            repository.delete.mockResolvedValue({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });

            const result = await deleteProductImage(repository)(
                productId,
                imageId,
            );

            expect(result).toEqual({
                success: false,
                reason: "IMAGE_NOT_FOUND",
            });
        });
    });
});