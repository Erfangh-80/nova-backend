import type { PrismaClient } from "../../../../generated/prisma/client.js";

import type {
    UserSecurityRepository,
    CreateEmailVerificationTokenInput,
    VerifyEmailTokenResult,
} from "../../application/ports/user-security.repository.js";

export function createPrismaUserSecurityRepository(
    prisma: PrismaClient,
): UserSecurityRepository {
    return {
        async findPasswordHash(userId) {
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { password: true },
            });

            return user?.password ?? null;
        },

        async updatePasswordAndRevokeSessions(
            userId,
            passwordHash,
            now,
        ) {
            return prisma.$transaction(async (tx) => {
                const updated = await tx.user.updateMany({
                    where: { id: userId },
                    data: { password: passwordHash },
                });

                if (updated.count !== 1) {
                    return false;
                }

                await tx.refreshSession.updateMany({
                    where: {
                        userId,
                        revokedAt: null,
                    },
                    data: {
                        revokedAt: now,
                    },
                });

                return true;
            });
        },

        async findEmailVerificationTarget(userId) {
            return prisma.user.findUnique({
                where: { id: userId },
                select: {
                    id: true,
                    email: true,
                    emailVerifiedAt: true,
                },
            });
        },

        async createEmailVerificationToken(
            input: CreateEmailVerificationTokenInput,
        ) {
            await prisma.$transaction(async (tx) => {
                await tx.emailVerificationToken.deleteMany({
                    where: { userId: input.userId },
                });

                await tx.emailVerificationToken.create({
                    data: input,
                });
            });
        },

        async deleteEmailVerificationToken(tokenHash) {
            await prisma.emailVerificationToken.deleteMany({
                where: { tokenHash },
            });
        },

        async verifyEmailToken(
            tokenHash,
            now,
        ): Promise<VerifyEmailTokenResult> {
            return prisma.$transaction(async (tx) => {
                const token = await tx.emailVerificationToken.findUnique({
                    where: { tokenHash },
                    include: {
                        user: {
                            select: {
                                id: true,
                                email: true,
                                emailVerifiedAt: true,
                            },
                        },
                    },
                });

                if (!token || token.usedAt) {
                    return {
                        success: false,
                        reason: "INVALID_TOKEN",
                    };
                }

                if (token.expiresAt <= now) {
                    return {
                        success: false,
                        reason: "TOKEN_EXPIRED",
                    };
                }

                if (token.user.emailVerifiedAt) {
                    return {
                        success: false,
                        reason: "EMAIL_ALREADY_VERIFIED",
                    };
                }

                // اگر ایمیل کاربر بعد از ارسال لینک عوض شده باشد،
                // توکن قبلی نباید ایمیل جدید را تأیید کند.
                if (token.email !== token.user.email) {
                    return {
                        success: false,
                        reason: "INVALID_TOKEN",
                    };
                }

                const consumed = await tx.emailVerificationToken.updateMany({
                    where: {
                        id: token.id,
                        usedAt: null,
                        expiresAt: { gt: now },
                    },
                    data: { usedAt: now },
                });

                if (consumed.count !== 1) {
                    return {
                        success: false,
                        reason: "INVALID_TOKEN",
                    };
                }

                await tx.user.update({
                    where: { id: token.userId },
                    data: { emailVerifiedAt: now },
                });

                return {
                    success: true,
                    userId: token.userId,
                };
            });
        },
    };
}