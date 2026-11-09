import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

describe("GET /users/me", () => {
    let email: string;
    const password = "StrongPassword123";
    const testEmails: string[] = [];

    beforeEach(() => {
        email = `current-user-${randomUUID()}@example.com`;
        testEmails.push(email);
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: {
                email: { in: testEmails },
            },
        });
    });

    async function createAuthenticatedUser() {
        const registerResponse = await request(app)
            .post("/auth/register")
            .send({ email, password });

        expect(registerResponse.status).toBe(201);

        const loginResponse = await request(app)
            .post("/auth/login")
            .send({ email, password });

        expect(loginResponse.status).toBe(200);

        return loginResponse.body.data.accessToken as string;
    }

    it("returns the current user", async () => {
        const accessToken = await createAuthenticatedUser();

        const response = await request(app)
            .get("/users/me")
            .set("Authorization", `Bearer ${accessToken}`);

        expect(response.status).toBe(200);

        expect(response.body.data).toMatchObject({ email });
        expect(response.body.data.password).toBeUndefined();
    });

    it("returns 401 when access token is missing", async () => {
        const response = await request(app).get("/users/me");

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("returns 401 when access token is invalid", async () => {
        const response = await request(app)
            .get("/users/me")
            .set("Authorization", "Bearer invalid-token");

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    it("returns 404 when the authenticated user no longer exists", async () => {
        const accessToken = await createAuthenticatedUser();

        await prisma.user.delete({
            where: { email },
        });

        const response = await request(app)
            .get("/users/me")
            .set("Authorization", `Bearer ${accessToken}`);

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("USER_NOT_FOUND");
    });
});