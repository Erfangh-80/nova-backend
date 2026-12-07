import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";

import app from "../../../../src/app.js";
import { prisma } from "../../../../src/config/prisma/prisma.js";

describe("User Security and Addresses API", () => {
    const email = `user-${randomUUID()}@nova.test`;
    const initialPassword = "InitialPassword123";
    const newPassword = "NewPassword456";

    let userId = "";
    let accessToken = "";
    let addressId = "";
    let secondAddressId = "";

    const auth = () => ({
        Authorization: `Bearer ${accessToken}`,
    });

    beforeAll(async () => {
        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl) {
            throw new Error("DATABASE_URL is required");
        }

        const databaseName = new URL(databaseUrl).pathname.slice(1);

        if (databaseName !== "nova_test_db") {
            throw new Error(
                `Integration tests must use nova_test_db, received ${databaseName}`,
            );
        }

        const registration = await request(app)
            .post("/auth/register")
            .send({
                email,
                password: initialPassword,
            });

        expect(registration.status).toBe(201);

        const login = await request(app)
            .post("/auth/login")
            .send({
                email,
                password: initialPassword,
            });

        expect(login.status).toBe(200);

        accessToken = login.body.data.accessToken;
        userId = login.body.data.user.id;
    });

    afterAll(async () => {
        if (userId) {
            await prisma.address.deleteMany({
                where: { userId },
            });

            await prisma.emailVerificationToken.deleteMany({
                where: { userId },
            });

            await prisma.refreshSession.deleteMany({
                where: { userId },
            });

            await prisma.user.deleteMany({
                where: { id: userId },
            });
        }
    });

    describe("Change Password", () => {
        it("rejects an incorrect current password", async () => {
            const response = await request(app)
                .patch("/users/me/password")
                .set(auth())
                .send({
                    currentPassword: "WrongPassword123",
                    newPassword,
                    confirmNewPassword: newPassword,
                });

            expect(response.status).toBe(400);
            expect(response.body.error.code).toBe(
                "INVALID_CURRENT_PASSWORD",
            );
        });

        it("rejects mismatched new passwords", async () => {
            const response = await request(app)
                .patch("/users/me/password")
                .set(auth())
                .send({
                    currentPassword: initialPassword,
                    newPassword,
                    confirmNewPassword: "DifferentPassword789",
                });

            expect(response.status).toBe(400);
            expect(response.body.error.code).toBe("VALIDATION_ERROR");
        });

        it("rejects using the current password as the new password", async () => {
            const response = await request(app)
                .patch("/users/me/password")
                .set(auth())
                .send({
                    currentPassword: initialPassword,
                    newPassword: initialPassword,
                    confirmNewPassword: initialPassword,
                });

            expect(response.status).toBe(400);
            expect(response.body.error.code).toBe("SAME_PASSWORD");
        });

        it("changes password and revokes refresh sessions", async () => {
            const response = await request(app)
                .patch("/users/me/password")
                .set(auth())
                .send({
                    currentPassword: initialPassword,
                    newPassword,
                    confirmNewPassword: newPassword,
                });

            expect(response.status).toBe(204);

            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { password: true },
            });

            expect(user).not.toBeNull();

            const sessions = await prisma.refreshSession.findMany({
                where: { userId },
            });

            expect(
                sessions.every((session) => session.revokedAt !== null),
            ).toBe(true);
        });

        it("rejects login with the old password", async () => {
            const response = await request(app)
                .post("/auth/login")
                .send({
                    email,
                    password: initialPassword,
                });

            expect(response.status).toBe(401);
        });

        it("allows login with the new password", async () => {
            const response = await request(app)
                .post("/auth/login")
                .send({
                    email,
                    password: newPassword,
                });

            expect(response.status).toBe(200);
        });
    });

    describe("Email Verification", () => {
        it("creates and verifies an email verification token", async () => {
            const logSpy = vi
                .spyOn(console, "info")
                .mockImplementation(() => { });

            try {
                const response = await request(app)
                    .post("/users/me/email-verification")
                    .set(auth());

                expect(response.status).toBe(202);

                const call = logSpy.mock.calls.find(
                    ([message]) =>
                        message === "Email verification link:",
                );

                expect(call).toBeDefined();

                const verificationUrl = String(call?.[1]);
                const token = new URL(verificationUrl).searchParams.get(
                    "token",
                );

                expect(token).toBeTruthy();

                const verification = await request(app)
                    .post("/users/email-verification/verify")
                    .send({ token });

                expect(verification.status).toBe(200);
                expect(
                    verification.body.data.emailVerified,
                ).toBe(true);

                const user = await prisma.user.findUnique({
                    where: { id: userId },
                    select: { emailVerifiedAt: true },
                });

                expect(user?.emailVerifiedAt).toBeInstanceOf(Date);

                const duplicate = await request(app)
                    .post("/users/email-verification/verify")
                    .send({ token });

                expect(duplicate.status).toBe(400);
            } finally {
                logSpy.mockRestore();
            }
        });

        it("does not send another verification email for a verified user", async () => {
            const response = await request(app)
                .post("/users/me/email-verification")
                .set(auth());

            expect(response.status).toBe(409);
            expect(response.body.error.code).toBe(
                "EMAIL_ALREADY_VERIFIED",
            );
        });
    });

    describe("Address Management", () => {
        const firstAddress = {
            title: "Home",
            receiverName: "Test User",
            receiverPhone: "09123456789",
            province: "Hamedan",
            city: "Hamedan",
            address: "Main Street, Building 10",
            postalCode: "1234567890",
            plaque: "10",
            unit: "2",
        };

        const secondAddress = {
            ...firstAddress,
            title: "Work",
            address: "Office Street, Building 20",
            plaque: "20",
        };

        it("creates the first address as default", async () => {
            const response = await request(app)
                .post("/users/me/addresses")
                .set(auth())
                .send(firstAddress);

            expect(response.status).toBe(201);
            expect(response.body.data.isDefault).toBe(true);

            addressId = response.body.data.id;
        });

        it("creates a second address as non-default", async () => {
            const response = await request(app)
                .post("/users/me/addresses")
                .set(auth())
                .send(secondAddress);

            expect(response.status).toBe(201);
            expect(response.body.data.isDefault).toBe(false);

            secondAddressId = response.body.data.id;
        });

        it("lists only the current user's addresses", async () => {
            const response = await request(app)
                .get("/users/me/addresses")
                .set(auth());

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(2);
        });

        it("gets an address by id", async () => {
            const response = await request(app)
                .get(`/users/me/addresses/${addressId}`)
                .set(auth());

            expect(response.status).toBe(200);
            expect(response.body.data.id).toBe(addressId);
        });

        it("updates an address", async () => {
            const response = await request(app)
                .patch(`/users/me/addresses/${addressId}`)
                .set(auth())
                .send({
                    title: "Updated Home",
                });

            expect(response.status).toBe(200);
            expect(response.body.data.title).toBe("Updated Home");
        });

        it("sets another address as default", async () => {
            const response = await request(app)
                .patch(`/users/me/addresses/${secondAddressId}/default`)
                .set(auth());

            expect(response.status).toBe(200);
            expect(response.body.data.isDefault).toBe(true);

            const defaults = await prisma.address.count({
                where: {
                    userId,
                    isDefault: true,
                },
            });

            expect(defaults).toBe(1);
        });

        it("promotes another address after deleting the default", async () => {
            const response = await request(app)
                .delete(`/users/me/addresses/${secondAddressId}`)
                .set(auth());

            expect(response.status).toBe(200);

            const remaining = await prisma.address.findUnique({
                where: { id: addressId },
            });

            expect(remaining?.isDefault).toBe(true);
        });

        it("rejects access to a missing address", async () => {
            const response = await request(app)
                .get(`/users/me/addresses/${randomUUID()}`)
                .set(auth());

            expect(response.status).toBe(404);
            expect(response.body.error.code).toBe("ADDRESS_NOT_FOUND");
        });
    });
});