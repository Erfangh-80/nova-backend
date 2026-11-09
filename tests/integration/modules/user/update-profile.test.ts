import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, it, expect } from "vitest";
import request from "supertest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

describe("PATCH /users/me", () => {
    let token: string;
    let userId: string;
    let email: string;

    const testEmails: string[] = [];

    beforeEach(async () => {
        email = `profile-${randomUUID()}@example.com`;
        testEmails.push(email);

        const register = await request(app)
            .post("/auth/register")
            .send({
                email,
                password: "StrongPassword123!",
            });

        expect(register.status).toBe(201);

        const login = await request(app)
            .post("/auth/login")
            .send({
                email,
                password: "StrongPassword123!",
            });

        expect(login.status).toBe(200);
        expect(login.body.data.accessToken).toBeTypeOf("string");

        token = login.body.data.accessToken;

        const user = await prisma.user.findUnique({
            where: { email },
        });

        expect(user).not.toBeNull();
        userId = user!.id;
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: {
                email: { in: testEmails },
            },
        });
    });

    it("should update profile", async () => {
        const response = await request(app)
            .patch("/users/me")
            .set("Authorization", `Bearer ${token}`)
            .send({
                firstName: "Erfan",
                lastName: "Gholami",
                phone: "09120000000",
                nationalCode: "0012345678",
                postalCode: "0123456789",
                address: "Hamedan",
            });

        expect(response.status).toBe(200);
        expect(response.body.user).toMatchObject({
            id: userId,
            email,
            firstName: "Erfan",
            lastName: "Gholami",
            phone: "09120000000",
            nationalCode: "0012345678",
            postalCode: "0123456789",
            address: "Hamedan",
        });

        expect(response.body.user.password).toBeUndefined();
        expect(response.body.user.passwordHash).toBeUndefined();
    });

    it("should update only provided fields", async () => {
        const response = await request(app)
            .patch("/users/me")
            .set("Authorization", `Bearer ${token}`)
            .send({ firstName: "Erfan" });

        expect(response.status).toBe(200);
        expect(response.body.user.firstName).toBe("Erfan");
        expect(response.body.user.lastName).toBeNull();
    });

    it("should reject invalid email", async () => {
        const response = await request(app)
            .patch("/users/me")
            .set("Authorization", `Bearer ${token}`)
            .send({ email: "invalid-email" });

        expect(response.status).toBe(400);
    });

    it("should reject empty update", async () => {
        const response = await request(app)
            .patch("/users/me")
            .set("Authorization", `Bearer ${token}`)
            .send({});

        expect(response.status).toBe(400);
    });

    it("should reject duplicate email", async () => {
        const duplicateEmail = `duplicate-${randomUUID()}@example.com`;
        testEmails.push(duplicateEmail);

        await prisma.user.create({
            data: {
                email: duplicateEmail,
                password: "hashed-password",
            },
        });

        const response = await request(app)
            .patch("/users/me")
            .set("Authorization", `Bearer ${token}`)
            .send({ email: duplicateEmail });

        expect(response.status).toBe(409);
    });

    it("should reject unauthenticated requests", async () => {
        const response = await request(app)
            .patch("/users/me")
            .send({ firstName: "Erfan" });

        expect(response.status).toBe(401);
    });
});