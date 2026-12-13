import { randomUUID } from "node:crypto";

import request from "supertest";

import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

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
const password = "StrongPassword123!";

const userOne = {
    email: `orders-user-one-${suffix}@test.com`,
    password,
};

const userTwo = {
    email: `orders-user-two-${suffix}@test.com`,
    password,
};

let userOneId = "";
let userTwoId = "";

let userOneToken = "";
let userTwoToken = "";

let categoryId = "";
let productId = "";
let addressId = "";

const auth = (token: string) => ({
    Authorization: `Bearer ${token}`,
});

async function createUser(
    credentials: {
        email: string;
        password: string;
    },
) {
    const register = await request(app)
        .post("/auth/register")
        .send(credentials);

    expect(register.status).toBe(201);

    const login = await request(app)
        .post("/auth/login")
        .send(credentials);

    expect(login.status).toBe(200);

    return {
        id: login.body.data.user.id as string,
        token: login.body.data.accessToken as string,
    };
}

async function createCartItem(quantity = 2) {
    const cart = await prisma.cart.upsert({
        where: {
            userId: userOneId,
        },
        create: {
            userId: userOneId,
        },
        update: {},
    });

    await prisma.cartItem.create({
        data: {
            cartId: cart.id,
            productId,
            quantity,
        },
    });
}

function createOrder() {
    return request(app)
        .post("/orders")
        .set(auth(userOneToken))
        .send({
            addressId,
        });
}

describe("Orders API Integration", () => {
    beforeAll(async () => {
        await prisma.$connect();

        const firstUser = await createUser(userOne);
        userOneId = firstUser.id;
        userOneToken = firstUser.token;

        await prisma.user.update({
            where: {
                id: userOneId,
            },
            data: {
                role: "ADMIN",
            },
        });

        const secondUser = await createUser(userTwo);
        userTwoId = secondUser.id;
        userTwoToken = secondUser.token;

        const category = await prisma.category.create({
            data: {
                name: `Orders Category ${suffix}`,
                slug: `orders-category-${suffix}`,
            },
        });

        categoryId = category.id;

        const product = await prisma.product.create({
            data: {
                name: `Orders Product ${suffix}`,
                slug: `orders-product-${suffix}`,
                price: "1000.00",
                stock: 10,
                status: "PUBLISHED",
                isActive: true,
                categoryId,
            },
        });

        productId = product.id;

        const address = await prisma.address.create({
            data: {
                userId: userOneId,
                title: "Home",
                receiverName: "Test Receiver",
                receiverPhone: "09120000000",
                province: "Tehran",
                city: "Tehran",
                address: "Test Street",
                postalCode: "1234567890",
                plaque: "10",
                unit: "2",
                isDefault: true,
            },
        });

        addressId = address.id;
    });

    beforeEach(async () => {
        await prisma.order.deleteMany({
            where: {
                userId: userOneId,
            },
        });

        await prisma.cart.deleteMany({
            where: {
                userId: userOneId,
            },
        });

        await prisma.product.update({
            where: {
                id: productId,
            },
            data: {
                stock: 10,
                price: "1000.00",
                name: `Orders Product ${suffix}`,
                isActive: true,
                status: "PUBLISHED",
            },
        });
    });

    afterAll(async () => {
        try {
            await prisma.order.deleteMany({
                where: {
                    userId: {
                        in: [userOneId, userTwoId],
                    },
                },
            });

            await prisma.cart.deleteMany({
                where: {
                    userId: {
                        in: [userOneId, userTwoId],
                    },
                },
            });

            if (addressId) {
                await prisma.address.deleteMany({
                    where: {
                        id: addressId,
                    },
                });
            }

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
                    id: {
                        in: [userOneId, userTwoId],
                    },
                },
            });
        } finally {
            await prisma.$disconnect();
        }
    });

    describe("POST /orders", () => {
        it("creates an order from the cart", async () => {
            await createCartItem(2);

            const response = await createOrder();
            console.log("CREATE ORDER RESPONSE:", response.status, response.body);

            expect(response.status).toBe(201);

            expect(response.body.data).toMatchObject({
                userId: userOneId,
                status: "PENDING",
                subtotal: "2000.00",
                shippingCost: "0.00",
                total: "2000.00",
                address: {
                    receiverName: "Test Receiver",
                    receiverPhone: "09120000000",
                    province: "Tehran",
                    city: "Tehran",
                    address: "Test Street",
                    postalCode: "1234567890",
                },
            });

            expect(response.body.data.orderNumber).toMatch(/^NOVA-/);

            expect(response.body.data.items).toHaveLength(1);

            expect(response.body.data.items[0]).toMatchObject({
                productId,
                productName: `Orders Product ${suffix}`,
                productSlug: `orders-product-${suffix}`,
                unitPrice: "1000.00",
                quantity: 2,
                lineTotal: "2000.00",
            });

            const product = await prisma.product.findUnique({
                where: {
                    id: productId,
                },
            });

            expect(product?.stock).toBe(8);

            const cart = await prisma.cart.findUnique({
                where: {
                    userId: userOneId,
                },
                include: {
                    items: true,
                },
            });

            expect(cart?.items).toHaveLength(0);
        });

        it("rejects creating an order without a cart", async () => {
            const response = await createOrder();

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("CART_NOT_FOUND");
        });

        it("rejects creating an order from an empty cart", async () => {
            await prisma.cart.create({
                data: {
                    userId: userOneId,
                },
            });

            const response = await createOrder();

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe("CART_EMPTY");
        });

        it("rejects an address that does not belong to the user", async () => {
            await createCartItem();

            const otherAddress = await prisma.address.create({
                data: {
                    userId: userTwoId,
                    title: "Other",
                    receiverName: "Other User",
                    receiverPhone: "09121111111",
                    province: "Tehran",
                    city: "Tehran",
                    address: "Other Street",
                    postalCode: "1111111111",
                },
            });

            const response = await request(app)
                .post("/orders")
                .set(auth(userOneToken))
                .send({
                    addressId: otherAddress.id,
                });

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("ADDRESS_NOT_FOUND");

            await prisma.address.delete({
                where: {
                    id: otherAddress.id,
                },
            });
        });

        it("rejects when product stock is insufficient without changing cart or stock", async () => {
            await createCartItem(11);

            const response = await createOrder();

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe("INSUFFICIENT_STOCK");

            const product = await prisma.product.findUnique({
                where: {
                    id: productId,
                },
            });

            expect(product?.stock).toBe(10);

            const cart = await prisma.cart.findUnique({
                where: {
                    userId: userOneId,
                },
                include: {
                    items: true,
                },
            });

            expect(cart?.items).toHaveLength(1);
            expect(cart?.items[0]?.quantity).toBe(11);

            expect(
                await prisma.order.count({
                    where: {
                        userId: userOneId,
                    },
                }),
            ).toBe(0);
        });

        it("rejects unavailable products", async () => {
            await createCartItem();

            await prisma.product.update({
                where: {
                    id: productId,
                },
                data: {
                    isActive: false,
                },
            });

            const response = await createOrder();

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe("PRODUCT_NOT_AVAILABLE");

            const product = await prisma.product.findUnique({
                where: {
                    id: productId,
                },
            });

            expect(product?.stock).toBe(10);
        });

        it("rejects invalid address IDs", async () => {
            const response = await request(app)
                .post("/orders")
                .set(auth(userOneToken))
                .send({
                    addressId: "invalid-id",
                });

            expect(response.status).toBe(400);

            expect(response.body.error.code).toBe("VALIDATION_ERROR");
        });

        it("preserves product and address snapshots", async () => {
            await createCartItem(2);

            const response = await createOrder();

            expect(response.status).toBe(201);

            const orderId = response.body.data.id as string;

            await prisma.product.update({
                where: {
                    id: productId,
                },
                data: {
                    name: "Changed Product Name",
                    price: "5000.00",
                },
            });

            await prisma.address.update({
                where: {
                    id: addressId,
                },
                data: {
                    receiverName: "Changed Receiver",
                    address: "Changed Address",
                },
            });

            const order = await prisma.order.findUnique({
                where: {
                    id: orderId,
                },
                include: {
                    items: true,
                },
            });

            expect(order?.items[0]?.productName).toBe(
                `Orders Product ${suffix}`,
            );

            expect(order?.items[0]?.unitPrice.toString()).toBe("1000");

            expect(order?.receiverName).toBe("Test Receiver");

            expect(order?.address).toBe("Test Street");
        });
    });

    describe("GET /orders", () => {
        it("returns only the authenticated user's orders", async () => {
            await createCartItem();

            await createOrder().expect(201);

            const response = await request(app)
                .get("/orders")
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data).toHaveLength(1);

            expect(response.body.data[0].userId).toBe(userOneId);
        });
    });

    describe("GET /orders/:orderId", () => {
        it("returns order details", async () => {
            await createCartItem();

            const created = await createOrder();

            const orderId = created.body.data.id;

            const response = await request(app)
                .get(`/orders/${orderId}`)
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data.id).toBe(orderId);
        });

        it("does not expose another user's order", async () => {
            await createCartItem();

            const created = await createOrder();

            const response = await request(app)
                .get(`/orders/${created.body.data.id}`)
                .set(auth(userTwoToken));

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("ORDER_NOT_FOUND");
        });

        it("returns 404 for an unknown order", async () => {
            const response = await request(app)
                .get(`/orders/${randomUUID()}`)
                .set(auth(userOneToken));

            expect(response.status).toBe(404);

            expect(response.body.error.code).toBe("ORDER_NOT_FOUND");
        });
    });

    describe("POST /orders/:orderId/cancel", () => {
        it("cancels a pending order and restores product stock", async () => {
            await createCartItem(2);

            const created = await createOrder();

            const orderId = created.body.data.id;

            const productAfterCreate = await prisma.product.findUnique({
                where: {
                    id: productId,
                },
            });

            expect(productAfterCreate?.stock).toBe(8);

            const response = await request(app)
                .post(`/orders/${orderId}/cancel`)
                .set(auth(userOneToken));

            expect(response.status).toBe(200);

            expect(response.body.data.status).toBe("CANCELLED");

            const productAfterCancel = await prisma.product.findUnique({
                where: {
                    id: productId,
                },
            });

            expect(productAfterCancel?.stock).toBe(10);

            const order = await prisma.order.findUnique({
                where: {
                    id: orderId,
                },
            });

            expect(order?.cancelledAt).toBeInstanceOf(Date);
        });

        it("does not allow cancelling an order twice", async () => {
            await createCartItem();

            const created = await createOrder();

            const orderId = created.body.data.id;

            await request(app)
                .post(`/orders/${orderId}/cancel`)
                .set(auth(userOneToken))
                .expect(200);

            const response = await request(app)
                .post(`/orders/${orderId}/cancel`)
                .set(auth(userOneToken));

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe(
                "ORDER_CANNOT_BE_CANCELLED",
            );
        });

        it("does not allow cancelling an order after processing starts", async () => {
            await createCartItem();

            const created = await createOrder();

            const orderId = created.body.data.id;

            await prisma.order.update({
                where: {
                    id: orderId,
                },
                data: {
                    status: "PROCESSING",
                },
            });

            const response = await request(app)
                .post(`/orders/${orderId}/cancel`)
                .set(auth(userOneToken));

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe(
                "ORDER_CANNOT_BE_CANCELLED",
            );
        });
    });

    describe("Authentication", () => {
        it("rejects unauthenticated requests", async () => {
            const responses = await Promise.all([
                request(app).post("/orders").send({
                    addressId,
                }),
                request(app).get("/orders"),
                request(app).get(`/orders/${randomUUID()}`),
                request(app).post(`/orders/${randomUUID()}/cancel`),
            ]);

            for (const response of responses) {
                expect(response.status).toBe(401);
            }
        });
    });

    describe("PATCH /admin/orders/:orderId/status", () => {
        it("allows an admin to advance an order status", async () => {
            await createCartItem();

            const created = await createOrder();

            const orderId = created.body.data.id;

            const response = await request(app)
                .patch(`/admin/orders/${orderId}/status`)
                .set(auth(userOneToken))
                .send({
                    status: "CONFIRMED",
                });

            expect(response.status).toBe(200);

            expect(response.body.data.status).toBe("CONFIRMED");
        });

        it("rejects invalid status transitions", async () => {
            await createCartItem();

            const created = await createOrder();

            const orderId = created.body.data.id;

            const response = await request(app)
                .patch(`/admin/orders/${orderId}/status`)
                .set(auth(userOneToken))
                .send({
                    status: "DELIVERED",
                });

            expect(response.status).toBe(409);

            expect(response.body.error.code).toBe(
                "INVALID_STATUS_TRANSITION",
            );
        });

        it("rejects regular users from changing order status", async () => {
            await createCartItem();

            const created = await createOrder();

            const response = await request(app)
                .patch(`/admin/orders/${created.body.data.id}/status`)
                .set(auth(userTwoToken))
                .send({
                    status: "CONFIRMED",
                });

            expect(response.status).toBe(403);
        });
    });
});