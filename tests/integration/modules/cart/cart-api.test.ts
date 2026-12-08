import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

const password = "StrongPassword123!";
const suffix = randomUUID();

const userOne = {
    email: `cart-user-one-${suffix}@test.com`,
    password,
};

const userTwo = {
    email: `cart-user-two-${suffix}@test.com`,
    password,
};

let userOneId = "";
let userTwoId = "";

let userOneToken = "";
let userTwoToken = "";

let categoryId = "";

let productId = "";
let lowStockProductId = "";
let inactiveProductId = "";

const auth = (token: string) => ({
    Authorization: `Bearer ${token}`,
});

const createProduct = async (
    name: string,
    slug: string,
    options?: {
        stock?: number;
        isActive?: boolean;
        status?: "PUBLISHED" | "DRAFT";
    },
) => {
    const response = await request(app)
        .post("/products")
        .set(auth(userOneToken))
        .send({
            name,
            slug,
            price: "1000",
            stock: options?.stock ?? 10,
            categoryId,
            status: options?.status ?? "PUBLISHED",
            isActive: options?.isActive ?? true,
        });

    expect(response.status).toBe(201);

    return response.body.data;
};

describe("Cart API Integration", () => {
    beforeAll(async () => {
        await prisma.$connect();

        // Register users
        const registerUserOne = await request(app)
            .post("/auth/register")
            .send(userOne);

        expect(registerUserOne.status).toBe(201);
        await prisma.user.update({
            where: {
                email: userOne.email,
            },
            data: {
                role: "ADMIN"
            },
        });

        const registerUserTwo = await request(app)
            .post("/auth/register")
            .send(userTwo);

        expect(registerUserTwo.status).toBe(201);

        // Login users
        const loginUserOne = await request(app)
            .post("/auth/login")
            .send(userOne);

        expect(loginUserOne.status).toBe(200);

        userOneToken = loginUserOne.body.data.accessToken;
        userOneId = loginUserOne.body.data.user.id;

        const loginUserTwo = await request(app)
            .post("/auth/login")
            .send(userTwo);

        expect(loginUserTwo.status).toBe(200);

        userTwoToken = loginUserTwo.body.data.accessToken;
        userTwoId = loginUserTwo.body.data.user.id;

        // Create category
        const categoryResponse = await request(app)
            .post("/categories")
            .set(auth(userOneToken))
            .send({
                name: `Cart Category ${suffix}`,
                slug: `cart-category-${suffix}`,
            });

        expect(categoryResponse.status).toBe(201);

        categoryId = categoryResponse.body.data.id;

        // Create products
        const product = await createProduct(
            `Cart Product ${suffix}`,
            `cart-product-${suffix}`,
        );

        productId = product.id;

        const lowStockProduct = await createProduct(
            `Low Stock Product ${suffix}`,
            `low-stock-product-${suffix}`,
            {
                stock: 2,
            },
        );

        lowStockProductId = lowStockProduct.id;

        const inactiveProduct = await createProduct(
            `Inactive Product ${suffix}`,
            `inactive-product-${suffix}`,
            {
                isActive: false,
            },
        );

        inactiveProductId = inactiveProduct.id;
    });

    beforeEach(async () => {
        // Each test starts with empty carts for both users.
        await prisma.cart.deleteMany({
            where: {
                userId: {
                    in: [userOneId, userTwoId],
                },
            },
        });
    });

    afterAll(async () => {
        // CartItem records are removed through Cart cascade.
        await prisma.cart.deleteMany({
            where: {
                userId: {
                    in: [userOneId, userTwoId],
                },
            },
        });

        await prisma.product.deleteMany({
            where: {
                id: {
                    in: [productId, lowStockProductId, inactiveProductId],
                },
            },
        });

        await prisma.category.deleteMany({
            where: {
                id: categoryId,
            },
        });

        await prisma.user.deleteMany({
            where: {
                email: {
                    in: [userOne.email, userTwo.email],
                },
            },
        });

        await prisma.$disconnect();
    });

    // --------------------------------------------------
    // GET /cart
    // --------------------------------------------------

    describe("GET /cart", () => {
        it("should return an empty cart for a user without cart", async () => {
            const response = await request(app)
                .get("/cart")
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data).toMatchObject({
                items: [],
                totalQuantity: 0,
                totalPrice: "0.00",
            });
        });

        it("should return cart items and calculated totals", async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);

            const response = await request(app)
                .get("/cart")
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data).toMatchObject({
                totalQuantity: 2,
                totalPrice: "2000.00",
            });

            expect(response.body.data.items).toHaveLength(1);

            expect(response.body.data.items[0]).toMatchObject({
                productId,
                quantity: 2,
                unitPrice: "1000",
                lineTotal: "2000.00",
            });
        });
    });

    // --------------------------------------------------
    // POST /cart/items
    // --------------------------------------------------

    describe("POST /cart/items", () => {
        it("should add a product to cart", async () => {
            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                });

            expect(response.status).toBe(201);

            expect(response.body.data).toMatchObject({
                totalQuantity: 2,
                totalPrice: "2000.00",
            });

            expect(response.body.data.items).toHaveLength(1);

            expect(response.body.data.items[0]).toMatchObject({
                productId,
                quantity: 2,
            });
        });

        it("should increase quantity when adding an existing product", async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);

            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 3,
                });

            expect(response.status).toBe(201);

            expect(response.body.data.items).toHaveLength(1);

            expect(response.body.data.items[0].quantity).toBe(5);

            expect(response.body.data.totalQuantity).toBe(5);

            expect(response.body.data.totalPrice).toBe("5000.00");
        });

        it("should reject adding a product with insufficient stock", async () => {
            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId: lowStockProductId,
                    quantity: 3,
                });

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe("INSUFFICIENT_STOCK");
        });

        it("should reject adding an inactive product", async () => {
            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId: inactiveProductId,
                    quantity: 1,
                });

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("PRODUCT_NOT_AVAILABLE");
        });

        it("should reject invalid quantity", async () => {
            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 0,
                });

            expect(response.status).toBe(400);
        });

        it("should reject invalid product ID", async () => {
            const response = await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId: "invalid-id",
                    quantity: 1,
                });

            expect(response.status).toBe(400);
        });
    });

    // --------------------------------------------------
    // PATCH /cart/items/:productId
    // --------------------------------------------------

    describe("PATCH /cart/items/:productId", () => {
        beforeEach(async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);
        });

        it("should update item quantity", async () => {
            const response = await request(app)
                .patch(`/cart/items/${productId}`)
                .set(auth(userOneToken))
                .send({
                    quantity: 4,
                });

            expect(response.status).toBe(200);

            expect(response.body.data.items).toHaveLength(1);

            expect(response.body.data.items[0]).toMatchObject({
                productId,
                quantity: 4,
            });

            expect(response.body.data.totalQuantity).toBe(4);

            expect(response.body.data.totalPrice).toBe("4000.00");
        });

        it("should reject quantity exceeding available stock", async () => {
            const response = await request(app)
                .patch(`/cart/items/${productId}`)
                .set(auth(userOneToken))
                .send({
                    quantity: 11,
                });

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe("INSUFFICIENT_STOCK");
        });

        it("should reject updating an item that does not belong to the user", async () => {
            const response = await request(app)
                .patch(`/cart/items/${productId}`)
                .set(auth(userTwoToken))
                .send({
                    quantity: 5,
                });

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("CART_NOT_FOUND");
        });

        it("should reject updating an item that does not exist", async () => {
            const response = await request(app)
                .patch(`/cart/items/${lowStockProductId}`)
                .set(auth(userOneToken))
                .send({
                    quantity: 1,
                });

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("ITEM_NOT_FOUND");
        });
    });

    // --------------------------------------------------
    // DELETE /cart/items/:productId
    // --------------------------------------------------

    describe("DELETE /cart/items/:productId", () => {
        beforeEach(async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);
        });

        it("should remove an item from cart", async () => {
            const response = await request(app)
                .delete(`/cart/items/${productId}`)
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data.items).toHaveLength(0);

            expect(response.body.data.totalQuantity).toBe(0);

            expect(response.body.data.totalPrice).toBe("0.00");
        });

        it("should reject removing an item that does not belong to the user", async () => {
            const response = await request(app)
                .delete(`/cart/items/${productId}`)
                .set(auth(userTwoToken));

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("CART_NOT_FOUND");
        });

        it("should reject removing an item that does not exist", async () => {
            const response = await request(app)
                .delete(`/cart/items/${lowStockProductId}`)
                .set(auth(userOneToken));

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("ITEM_NOT_FOUND");
        });
    });

    // --------------------------------------------------
    // DELETE /cart
    // --------------------------------------------------

    describe("DELETE /cart", () => {
        it("should clear all cart items", async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);

            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId: lowStockProductId,
                    quantity: 1,
                })
                .expect(201);

            const response = await request(app)
                .delete("/cart")
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data.items).toHaveLength(0);

            expect(response.body.data.totalQuantity).toBe(0);

            expect(response.body.data.totalPrice).toBe("0.00");
        });

        it("should not affect another user's cart", async () => {
            await request(app)
                .post("/cart/items")
                .set(auth(userOneToken))
                .send({
                    productId,
                    quantity: 2,
                })
                .expect(201);

            await request(app)
                .post("/cart/items")
                .set(auth(userTwoToken))
                .send({
                    productId,
                    quantity: 3,
                })
                .expect(201);

            await request(app)
                .delete("/cart")
                .set(auth(userOneToken))
                .expect(200);

            const userTwoCart = await request(app)
                .get("/cart")
                .set(auth(userTwoToken));

            expect(userTwoCart.status).toBe(200);

            expect(userTwoCart.body.data.totalQuantity).toBe(3);

            expect(userTwoCart.body.data.items).toHaveLength(1);
        });
    });

    // --------------------------------------------------
    // Authentication
    // --------------------------------------------------

    describe("Authentication", () => {
        it("should reject unauthenticated requests", async () => {
            const responses = await Promise.all([
                request(app).get("/cart"),

                request(app).post("/cart/items").send({
                    productId,
                    quantity: 1,
                }),

                request(app).patch(`/cart/items/${productId}`).send({
                    quantity: 2,
                }),

                request(app).delete(`/cart/items/${productId}`),

                request(app).delete("/cart"),
            ]);

            for (const response of responses) {
                expect(response.status).toBe(401);
            }
        });
    });
})