import { randomUUID } from "node:crypto";

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is required");
}

const databaseName = new URL(connectionString).pathname.slice(1);

if (databaseName !== "nova_test_db") {
    throw new Error(
        `Integration tests must use nova_test_db, received: ${databaseName}`,
    );
}

const suffix = randomUUID();
const email = `product-image-${suffix}@example.com`;
const password = "StrongPassword123!";

let accessToken = "";
let categoryId = "";
let productId = "";
let anotherProductId = "";

const imageIds: string[] = [];

function auth() {
    return {
        Authorization: `Bearer ${accessToken}`,
    };
}

async function createImage(storageKey: string) {
    const response = await request(app)
        .post(`/products/${productId}/images`)
        .set(auth())
        .send({ storageKey });

    expect(response.status).toBe(201);

    imageIds.push(response.body.data.id);

    return response.body.data;
}

describe("Product Images API", () => {
    beforeAll(async () => {
        const registerResponse = await request(app)
            .post("/auth/register")
            .send({
                email,
                password,
            });

        expect(registerResponse.status).toBe(201);

        const loginResponse = await request(app)
            .post("/auth/login")
            .send({
                email,
                password,
            });

        expect(loginResponse.status).toBe(200);

        accessToken = loginResponse.body.data.accessToken;

        const categoryResponse = await request(app)
            .post("/categories")
            .set(auth())
            .send({
                name: `Image Test Category ${suffix}`,
                slug: `image-test-category-${suffix}`,
            });

        expect(categoryResponse.status).toBe(201);

        categoryId = categoryResponse.body.data.id;

        const productResponse = await request(app)
            .post("/products")
            .set(auth())
            .send({
                name: `Image Test Product ${suffix}`,
                slug: `image-test-product-${suffix}`,
                price: "1000",
                stock: 10,
                categoryId,
                status: "PUBLISHED",
            });

        expect(productResponse.status).toBe(201);

        productId = productResponse.body.data.id;

        const anotherProductResponse = await request(app)
            .post("/products")
            .set(auth())
            .send({
                name: `Another Image Product ${suffix}`,
                slug: `another-image-product-${suffix}`,
                price: "2000",
                stock: 5,
                categoryId,
                status: "PUBLISHED",
            });

        expect(anotherProductResponse.status).toBe(201);

        anotherProductId = anotherProductResponse.body.data.id;
    });

    afterAll(async () => {
        await prisma.productImage.deleteMany({
            where: {
                productId: {
                    in: [productId, anotherProductId].filter(Boolean),
                },
            },
        });

        await prisma.product.deleteMany({
            where: {
                id: {
                    in: [productId, anotherProductId].filter(Boolean),
                },
            },
        });

        if (categoryId) {
            await prisma.category.deleteMany({
                where: { id: categoryId },
            });
        }

        await prisma.user.deleteMany({
            where: { email },
        });
    });

    it("requires authentication when adding an image", async () => {
        const response = await request(app)
            .post(`/products/${productId}/images`)
            .send({
                storageKey: "products/test.webp",
            });

        expect(response.status).toBe(401);
    });

    it("validates image input", async () => {
        const response = await request(app)
            .post(`/products/${productId}/images`)
            .set(auth())
            .send({
                storageKey: "",
            });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("adds the first image as primary", async () => {
        const image = await createImage("products/first.webp");

        expect(image.storageKey).toBe("products/first.webp");
        expect(image.isPrimary).toBe(true);
        expect(image.productId).toBe(productId);
    });

    it("adds subsequent images as non-primary", async () => {
        const image = await createImage("products/second.webp");

        expect(image.isPrimary).toBe(false);
    });

    it("lists product images", async () => {
        const response = await request(app)
            .get(`/products/${productId}/images`);

        expect(response.status).toBe(200);
        expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it("gets an image by ID", async () => {
        const imageId = imageIds[0];

        const response = await request(app)
            .get(`/products/${productId}/images/${imageId}`);

        expect(response.status).toBe(200);
        expect(response.body.data.id).toBe(imageId);
    });

    it("does not expose an image through another product", async () => {
        const imageId = imageIds[0];

        const response = await request(app)
            .get(`/products/${anotherProductId}/images/${imageId}`);

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("IMAGE_NOT_FOUND");
    });

    it("updates image metadata", async () => {
        const imageId = imageIds[1];

        const response = await request(app)
            .patch(`/products/${productId}/images/${imageId}`)
            .set(auth())
            .send({
                altText: "Updated alt text",
                sortOrder: 5,
            });

        expect(response.status).toBe(200);
        expect(response.body.data.altText).toBe("Updated alt text");
        expect(response.body.data.sortOrder).toBe(5);
    });

    it("rejects empty update payload", async () => {
        const imageId = imageIds[0];

        const response = await request(app)
            .patch(`/products/${productId}/images/${imageId}`)
            .set(auth())
            .send({});

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("sets another image as primary", async () => {
        const imageId = imageIds[1];

        const response = await request(app)
            .patch(`/products/${productId}/images/${imageId}/primary`)
            .set(auth());

        expect(response.status).toBe(200);
        expect(response.body.data.isPrimary).toBe(true);

        const images = await prisma.productImage.findMany({
            where: { productId },
        });

        expect(images.filter((image) => image.isPrimary)).toHaveLength(1);
        expect(images.find((image) => image.id === imageId)?.isPrimary).toBe(true);
    });

    it("rejects setting an image from another product as primary", async () => {
        const imageId = imageIds[0];

        const response = await request(app)
            .patch(`/products/${anotherProductId}/images/${imageId}/primary`)
            .set(auth());

        expect(response.status).toBe(404);
    });

    it("deletes an image and promotes a replacement when needed", async () => {
        const image = await createImage("products/third.webp");

        const setPrimaryResponse = await request(app)
            .patch(`/products/${productId}/images/${image.id}/primary`)
            .set(auth());

        expect(setPrimaryResponse.status).toBe(200);

        const deleteResponse = await request(app)
            .delete(`/products/${productId}/images/${image.id}`)
            .set(auth());

        expect(deleteResponse.status).toBe(200);
        expect(deleteResponse.body.data.deleted).toBe(true);

        const remainingImages = await prisma.productImage.findMany({
            where: { productId },
        });

        expect(remainingImages.some((item) => item.isPrimary)).toBe(true);
        expect(remainingImages.filter((item) => item.isPrimary)).toHaveLength(1);
    });

    it("returns 404 when deleting a non-existent image", async () => {
        const response = await request(app)
            .delete(`/products/${productId}/images/${randomUUID()}`)
            .set(auth());

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("IMAGE_NOT_FOUND");
    });
});