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

const categoryId = randomUUID();

const userEmails: string[] = [];

let regularUserToken: string;
let inactiveAdminToken: string;
let deletedAdminToken: string;
let activeAdminToken: string;

async function createAuthenticatedUser(
    role: "USER" | "ADMIN" = "USER",
): Promise<{ email: string; accessToken: string }> {
    const email = `admin-dashboard-${randomUUID()}@example.com`;

    const register = await request(app)
        .post("/auth/register")
        .send({
            email,
            password,
        });

    expect(register.status).toBe(201);

    await prisma.user.update({
        where: { email },
        data: { role },
    });

    const login = await request(app)
        .post("/auth/login")
        .send({
            email,
            password,
        });

    expect(login.status).toBe(200);

    userEmails.push(email);

    return {
        email,
        accessToken: login.body.data.accessToken as string,
    };
}

function auth(accessToken: string) {
    return {
        Authorization: `Bearer ${accessToken}`,
    };
}

async function getExpectedStats() {
    const [
        totalUsers,
        activeUsers,
        totalProducts,
        activeProducts,
        draftProducts,
        publishedProducts,
        totalCategories,
    ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({
            where: { isActive: true },
        }),
        prisma.product.count(),
        prisma.product.count({
            where: { isActive: true },
        }),
        prisma.product.count({
            where: { status: "DRAFT" },
        }),
        prisma.product.count({
            where: { status: "PUBLISHED" },
        }),
        prisma.category.count(),
    ]);

    return {
        users: {
            total: totalUsers,
            active: activeUsers,
            inactive: totalUsers - activeUsers,
        },
        products: {
            total: totalProducts,
            active: activeProducts,
            inactive: totalProducts - activeProducts,
            draft: draftProducts,
            published: publishedProducts,
        },
        categories: {
            total: totalCategories,
        },
    };
}

describe("Admin Dashboard API", () => {
    beforeAll(async () => {
        await prisma.$connect();

        await prisma.category.create({
            data: {
                id: categoryId,
                name: `Dashboard Category ${suffix}`,
                slug: `dashboard-category-${suffix}`,
            },
        });

        await prisma.product.createMany({
            data: [
                {
                    name: "Dashboard Draft Product",
                    slug: `dashboard-draft-${suffix}`,
                    price: "1000.00",
                    stock: 10,
                    status: "DRAFT",
                    isActive: true,
                    categoryId,
                },
                {
                    name: "Dashboard Inactive Product",
                    slug: `dashboard-inactive-${suffix}`,
                    price: "2000.00",
                    stock: 5,
                    status: "PUBLISHED",
                    isActive: false,
                    categoryId,
                },
                {
                    name: "Dashboard Published Product",
                    slug: `dashboard-published-${suffix}`,
                    price: "3000.00",
                    stock: 15,
                    status: "PUBLISHED",
                    isActive: true,
                    categoryId,
                },
            ],
        });

        const regularUser = await createAuthenticatedUser("USER");
        regularUserToken = regularUser.accessToken;

        const inactiveAdmin = await createAuthenticatedUser("ADMIN");
        inactiveAdminToken = inactiveAdmin.accessToken;

        await prisma.user.update({
            where: { email: inactiveAdmin.email },
            data: { isActive: false },
        });

        const deletedAdmin = await createAuthenticatedUser("ADMIN");
        deletedAdminToken = deletedAdmin.accessToken;

        await prisma.user.delete({
            where: { email: deletedAdmin.email },
        });

        const activeAdmin = await createAuthenticatedUser("ADMIN");
        activeAdminToken = activeAdmin.accessToken;
    });

    afterAll(async () => {
        try {
            await prisma.product.deleteMany({
                where: {
                    categoryId,
                },
            });

            await prisma.category.deleteMany({
                where: {
                    id: categoryId,
                },
            });

            if (userEmails.length > 0) {
                await prisma.user.deleteMany({
                    where: {
                        email: {
                            in: userEmails,
                        },
                    },
                });
            }
        } finally {
            await prisma.$disconnect();
        }
    });

    it("rejects guests with 401", async () => {
        const response = await request(app)
            .get("/admin/dashboard");

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("rejects regular users with 403", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(regularUserToken));

        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");
    });

    it("rejects inactive administrators with 401", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(inactiveAdminToken));

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("rejects deleted administrators with 401", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(deletedAdminToken));

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("allows active administrators to access the dashboard", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(activeAdminToken));

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty("data");
    });

    it("returns the complete dashboard statistics structure", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(activeAdminToken));

        expect(response.status).toBe(200);

        expect(response.body).toEqual({
            data: {
                users: {
                    total: expect.any(Number),
                    active: expect.any(Number),
                    inactive: expect.any(Number),
                },
                products: {
                    total: expect.any(Number),
                    active: expect.any(Number),
                    inactive: expect.any(Number),
                    draft: expect.any(Number),
                    published: expect.any(Number),
                },
                categories: {
                    total: expect.any(Number),
                },
            },
        });
    });

    it("returns statistics matching the database records", async () => {
        const expectedStats = await getExpectedStats();

        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(activeAdminToken));

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual(expectedStats);
    });

    it("includes the seeded product statuses and active states in the statistics", async () => {
        const response = await request(app)
            .get("/admin/dashboard")
            .set(auth(activeAdminToken));

        expect(response.status).toBe(200);

        expect(response.body.data.products).toMatchObject({
            draft: expect.any(Number),
            published: expect.any(Number),
        });

        const seededProducts = await prisma.product.findMany({
            where: {
                categoryId,
            },
            select: {
                status: true,
                isActive: true,
            },
        });

        expect(seededProducts).toHaveLength(3);
        expect(
            seededProducts.filter((product) => product.status === "DRAFT"),
        ).toHaveLength(1);
        expect(
            seededProducts.filter((product) => product.status === "PUBLISHED"),
        ).toHaveLength(2);
        expect(
            seededProducts.filter((product) => !product.isActive),
        ).toHaveLength(1);
    });
});