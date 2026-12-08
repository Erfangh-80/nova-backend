import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

const adminEmail = `category-admin-${suffix}@example.com`;
const userEmail = `category-user-${suffix}@example.com`;

const password = "StrongPassword123!";

let adminAccessToken = "";
let userAccessToken = "";
let categoryId = "";

function auth(token: string) {
    return {
        Authorization: `Bearer ${token}`,
    };
}

describe("Categories API Authorization", () => {
    beforeAll(async () => {
        await prisma.$connect();

        const adminRegister = await request(app)
            .post("/auth/register")
            .send({
                email: adminEmail,
                password,
            });

        expect(adminRegister.status).toBe(201);

        await prisma.user.update({
            where: { email: adminEmail },
            data: { role: "ADMIN" },
        });

        const adminLogin = await request(app)
            .post("/auth/login")
            .send({
                email: adminEmail,
                password,
            });

        expect(adminLogin.status).toBe(200);

        adminAccessToken = adminLogin.body.data.accessToken;

        const userRegister = await request(app)
            .post("/auth/register")
            .send({
                email: userEmail,
                password,
            });

        expect(userRegister.status).toBe(201);

        const userLogin = await request(app)
            .post("/auth/login")
            .send({
                email: userEmail,
                password,
            });

        expect(userLogin.status).toBe(200);

        userAccessToken = userLogin.body.data.accessToken;

        const categoryResponse = await request(app)
            .post("/categories")
            .set(auth(adminAccessToken))
            .send({
                name: `Authorization Test Category ${suffix}`,
                slug: `authorization-test-category-${suffix}`,
            });

        expect(categoryResponse.status).toBe(201);

        categoryId = categoryResponse.body.data.id;
    });

    afterAll(async () => {
        try {
            if (categoryId) {
                await prisma.category.deleteMany({
                    where: { id: categoryId },
                });
            }

            await prisma.user.deleteMany({
                where: {
                    email: {
                        in: [adminEmail, userEmail],
                    },
                },
            });
        } finally {
            await prisma.$disconnect();
        }
    });

    it("requires authentication when creating a category", async () => {
        const response = await request(app)
            .post("/categories")
            .send({
                name: "Unauthorized Category",
                slug: `unauthorized-${suffix}`,
            });

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("rejects regular users from creating categories", async () => {
        const response = await request(app)
            .post("/categories")
            .set(auth(userAccessToken))
            .send({
                name: "Forbidden Category",
                slug: `forbidden-${suffix}`,
            });

        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");
    });

    it("rejects regular users from updating categories", async () => {
        const response = await request(app)
            .patch(`/categories/${categoryId}`)
            .set(auth(userAccessToken))
            .send({
                name: "Unauthorized Category Update",
            });

        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");

        const category = await prisma.category.findUnique({
            where: { id: categoryId },
        });

        expect(category?.name).toBe(`Authorization Test Category ${suffix}`);
    });

    it("rejects regular users from deleting categories", async () => {
        const response = await request(app)
            .delete(`/categories/${categoryId}`)
            .set(auth(userAccessToken));

        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");

        const category = await prisma.category.findUnique({
            where: { id: categoryId },
        });

        expect(category).not.toBeNull();
    });
});