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
    throw new Error("DATABASE_URL is required");
}

const databaseName = new URL(connectionString).pathname.slice(1);

if (databaseName !== "nova_test_db") {
    throw new Error(
        `Integration tests must use nova_test_db, received: ${databaseName}`,
    );
}

const suffix = randomUUID();
const password = "StrongPassword123!";

const userOneEmail = `favorite-user-one-${suffix}@example.com`;
const userTwoEmail = `favorite-user-two-${suffix}@example.com`;

let userOneToken = "";
let userTwoToken = "";

let categoryId = "";
let productId = "";

function auth(token: string) {
    return {
        Authorization: `Bearer ${token}`,
    };
}

describe("Favorites API", () => {
    beforeAll(async () => {
        await prisma.$connect();

        // Create first user
        const firstRegister = await request(app)
            .post("/auth/register")
            .send({
                email: userOneEmail,
                password,
            });

        expect(firstRegister.status).toBe(201);
        await prisma.user.update({
            where: {
                email: userOneEmail,
            },
            data: {
                role: "ADMIN",
            },
        });

        const firstLogin = await request(app)
            .post("/auth/login")
            .send({
                email: userOneEmail,
                password,
            });

        expect(firstLogin.status).toBe(200);

        userOneToken = firstLogin.body.data.accessToken;

        // Create second user
        const secondRegister = await request(app)
            .post("/auth/register")
            .send({
                email: userTwoEmail,
                password,
            });

        expect(secondRegister.status).toBe(201);

        const secondLogin = await request(app)
            .post("/auth/login")
            .send({
                email: userTwoEmail,
                password,
            });

        expect(secondLogin.status).toBe(200);

        userTwoToken = secondLogin.body.data.accessToken;

        // Create category
        const categoryResponse = await request(app)
            .post("/categories")
            .set(auth(userOneToken))
            .send({
                name: `Favorite Category ${suffix}`,
                slug: `favorite-category-${suffix}`,
            });

        expect(categoryResponse.status).toBe(201);

        categoryId = categoryResponse.body.data.id;

        // Create product
        const productResponse = await request(app)
            .post("/products")
            .set(auth(userOneToken))
            .send({
                name: `Favorite Product ${suffix}`,
                slug: `favorite-product-${suffix}`,
                price: "1000",
                stock: 10,
                categoryId,
                status: "PUBLISHED",
                isActive: true,
            });

        expect(productResponse.status).toBe(201);

        productId = productResponse.body.data.id;
    });

    afterAll(async () => {
        try {
            if (productId) {
                await prisma.product.deleteMany({
                    where: {
                        id: productId,
                    },
                });
            }

            if (categoryId) {
                await prisma.category.deleteMany({
                    where: {
                        id: categoryId,
                    },
                });
            }

            await prisma.user.deleteMany({
                where: {
                    email: {
                        in: [
                            userOneEmail,
                            userTwoEmail,
                        ],
                    },
                },
            });
        } finally {
            await prisma.$disconnect();
        }
    });

    it("requires authentication", async () => {
        const response = await request(app)
            .get("/favorites");

        expect(response.status).toBe(401);

        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("validates the product ID when adding a favorite", async () => {
        const response = await request(app)
            .post("/favorites")
            .set(auth(userOneToken))
            .send({
                productId: "invalid-id",
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("returns PRODUCT_NOT_FOUND for a missing product", async () => {
        const response = await request(app)
            .post("/favorites")
            .set(auth(userOneToken))
            .send({
                productId: randomUUID(),
            });

        expect(response.status).toBe(404);

        expect(response.body.error.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("adds a product to favorites", async () => {
        const response = await request(app)
            .post("/favorites")
            .set(auth(userOneToken))
            .send({
                productId,
            });

        expect(response.status).toBe(201);

        expect(response.body.data).toMatchObject({
            productId,
            product: {
                id: productId,
                name: `Favorite Product ${suffix}`,
            },
        });
    });

    it("prevents adding the same product twice", async () => {
        const response = await request(app)
            .post("/favorites")
            .set(auth(userOneToken))
            .send({
                productId,
            });

        expect(response.status).toBe(409);

        expect(response.body.error.code).toBe(
            "FAVORITE_ALREADY_EXISTS",
        );
    });

    it("lists favorites belonging only to the authenticated user", async () => {
        const response = await request(app)
            .get("/favorites")
            .set(auth(userOneToken));

        expect(response.status).toBe(200);

        expect(response.body.data).toHaveLength(1);

        expect(response.body.data[0]).toMatchObject({
            productId,
            product: {
                id: productId,
            },
        });
    });

    it("does not expose another user's favorites", async () => {
        const response = await request(app)
            .get("/favorites")
            .set(auth(userTwoToken));

        expect(response.status).toBe(200);

        expect(response.body.data).toEqual([]);
    });

    it("does not allow another user to remove a favorite", async () => {
        const response = await request(app)
            .delete(`/favorites/${productId}`)
            .set(auth(userTwoToken));

        expect(response.status).toBe(404);

        expect(response.body.error.code).toBe(
            "FAVORITE_NOT_FOUND",
        );

        const favorite = await prisma.favorite.findUnique({
            where: {
                userId_productId: {
                    userId: (
                        await prisma.user.findUniqueOrThrow({
                            where: { email: userOneEmail },
                            select: { id: true },
                        })
                    ).id,
                    productId,
                },
            },
        });

        expect(favorite).not.toBeNull();
    });

    it("removes a favorite belonging to the authenticated user", async () => {
        const response = await request(app)
            .delete(`/favorites/${productId}`)
            .set(auth(userOneToken));

        expect(response.status).toBe(200);

        expect(response.body.data).toEqual({
            productId,
            deleted: true,
        });

        const listResponse = await request(app)
            .get("/favorites")
            .set(auth(userOneToken));

        expect(listResponse.status).toBe(200);

        expect(listResponse.body.data).toEqual([]);
    });

    it("returns 404 when removing a non-existent favorite", async () => {
        const response = await request(app)
            .delete(`/favorites/${randomUUID()}`)
            .set(auth(userOneToken));

        expect(response.status).toBe(404);

        expect(response.body.error.code).toBe(
            "FAVORITE_NOT_FOUND",
        );
    });

    it("rejects an invalid product ID in the delete route", async () => {
        const response = await request(app)
            .delete("/favorites/invalid-id")
            .set(auth(userOneToken));

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(
            "INVALID_PARAMETER",
        );
    });
});