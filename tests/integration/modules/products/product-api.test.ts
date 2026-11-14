import { randomUUID } from "node:crypto";

import request from "supertest";

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from "vitest";

import app from "../../../../src/app.js";

import {
    prisma,
} from "../../../../src/config/prisma/prisma.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is not defined");
}

const databaseName = new URL(connectionString).pathname.slice(1);

if (databaseName !== "nova_test_db") {
    throw new Error(
        `Integration tests must use nova_test_db, received: ${databaseName}`,
    );
}

const suffix = randomUUID();

const email = `product-api-${suffix}@example.com`;

const password = "StrongPassword123!";

const categoryId = randomUUID();

const createdProductIds: string[] = [];

let accessToken: string;

async function createProduct(
    payload: Record<string, unknown> = {},
) {
    const response = await request(app)
        .post("/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
            name: "Mechanical Keyboard",
            slug: `mechanical-keyboard-${randomUUID().slice(0, 8)}`,
            description: "A mechanical keyboard",
            price: "1250000.00",
            stock: 10,
            status: "PUBLISHED",
            isActive: true,
            categoryId,
            ...payload,
        });

    if (response.status === 201) {
        createdProductIds.push(response.body.data.id as string);
    }

    return response;
}

describe("Products API", () => {
    beforeAll(async () => {
        await prisma.$connect();

        await prisma.category.create({
            data: {
                id: categoryId,
                name: "Keyboards",
                slug: `keyboards-${suffix}`,
            },
        });

        const register = await request(app)
            .post("/auth/register")
            .send({
                email,
                password,
            });

        expect(register.status).toBe(201);

        const login = await request(app)
            .post("/auth/login")
            .send({
                email,
                password,
            });

        expect(login.status).toBe(200);

        accessToken = login.body.data.accessToken as string;
    });

    afterAll(async () => {
        try {
            if (createdProductIds.length) {
                await prisma.product.deleteMany({
                    where: {
                        id: {
                            in: createdProductIds,
                        },
                    },
                });
            }

            await prisma.user.deleteMany({
                where: { email },
            });

            await prisma.category.deleteMany({
                where: { id: categoryId },
            });
        } finally {
            await prisma.$disconnect();
        }
    });

    it("requires authentication for product mutations", async () => {
        const response = await request(app)
            .post("/products")
            .send({});

        expect(response.status).toBe(401);

        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("validates create payload", async () => {
        const response = await request(app)
            .post("/products")
            .set("Authorization", `Bearer ${accessToken}`)
            .send({
                name: "",
                slug: "Invalid Slug",
                price: -1,
                stock: -2,
                categoryId: "bad-id",
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("creates, retrieves, lists, updates and deletes a product", async () => {
        const created = await createProduct();

        expect(created.status).toBe(201);

        expect(created.body.data).toMatchObject({
            name: "Mechanical Keyboard",
            slug: expect.stringMatching(/^mechanical-keyboard-/),
            price: "1250000",
            stock: 10,
            status: "PUBLISHED",
            isActive: true,
            categoryId,
        });

        const id = created.body.data.id as string;

        const fetched = await request(app)
            .get(`/products/${id}`);

        expect(fetched.status).toBe(200);

        expect(fetched.body.data.id).toBe(id);

        const listed = await request(app)
            .get("/products")
            .query({
                search: "Mechanical",
                categoryId,
                page: 1,
                limit: 5,
            });

        expect(listed.status).toBe(200);

        expect(
            listed.body.data.some(
                (item: { id: string }) => item.id === id,
            ),
        ).toBe(true);

        expect(listed.body.meta).toMatchObject({
            page: 1,
            limit: 5,
        });

        const updated = await request(app)
            .patch(`/products/${id}`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({
                name: "Updated Keyboard",
                stock: 4,
                isActive: false,
            });

        expect(updated.status).toBe(200);

        expect(updated.body.data).toMatchObject({
            name: "Updated Keyboard",
            stock: 4,
            isActive: false,
        });

        const deleted = await request(app)
            .delete(`/products/${id}`)
            .set("Authorization", `Bearer ${accessToken}`);

        expect(deleted.status).toBe(200);

        expect(deleted.body.data).toMatchObject({
            id,
            deleted: true,
        });

        createdProductIds.splice(
            createdProductIds.indexOf(id),
            1,
        );

        const missing = await request(app)
            .get(`/products/${id}`);

        expect(missing.status).toBe(404);

        expect(missing.body.error.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("rejects duplicate slugs", async () => {
        const slug = `duplicate-${randomUUID()}`;

        const first = await createProduct({ slug });

        expect(first.status).toBe(201);

        const second = await createProduct({ slug });

        expect(second.status).toBe(409);

        expect(second.body.error.code).toBe("SLUG_ALREADY_EXISTS");
    });

    it("does not expose draft or inactive products in the public listing by default", async () => {
        const draft = await createProduct({
            status: "DRAFT",
        });

        expect(draft.status).toBe(201);

        const inactive = await createProduct({
            isActive: false,
        });

        expect(inactive.status).toBe(201);

        const response = await request(app)
            .get("/products");

        expect(response.status).toBe(200);

        const ids = response.body.data.map(
            (item: { id: string }) => item.id,
        );

        expect(ids).not.toContain(draft.body.data.id);

        expect(ids).not.toContain(inactive.body.data.id);

        const hiddenDraft = await request(app)
            .get(`/products/${draft.body.data.id}`);

        const hiddenInactive = await request(app)
            .get(`/products/${inactive.body.data.id}`);

        expect(hiddenDraft.status).toBe(404);

        expect(hiddenInactive.status).toBe(404);
    });

    it("returns 404 for an unknown product update and category", async () => {
        const update = await request(app)
            .patch(`/products/${randomUUID()}`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({
                name: "Missing",
            });

        expect(update.status).toBe(404);

        expect(update.body.error.code).toBe("PRODUCT_NOT_FOUND");

        const invalidCategory = await createProduct({
            categoryId: randomUUID(),
        });

        expect(invalidCategory.status).toBe(404);

        expect(invalidCategory.body.error.code).toBe("CATEGORY_NOT_FOUND");
    });
});