import { createHash, randomBytes } from "node:crypto";

import type { UserSecurityRepository } from "../ports/user-security.repository.js";
import type { EmailSender } from "../ports/email-sender.port.js";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export type RequestEmailVerificationResult =
    | { success: true }
    | {
        success: false;
        reason: "USER_NOT_FOUND" | "EMAIL_ALREADY_VERIFIED";
    };

export function createRequestEmailVerification(
    repository: UserSecurityRepository,
    emailSender: EmailSender,
) {
    return async (
        userId: string,
    ): Promise<RequestEmailVerificationResult> => {
        const user = await repository.findEmailVerificationTarget(userId);

        if (!user) {
            return { success: false, reason: "USER_NOT_FOUND" };
        }

        if (user.emailVerifiedAt) {
            return {
                success: false,
                reason: "EMAIL_ALREADY_VERIFIED",
            };
        }

        const token = randomBytes(32).toString("base64url");
        const tokenHash = createHash("sha256")
            .update(token)
            .digest("hex");

        const now = new Date();
        const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS);

        await repository.createEmailVerificationToken({
            userId,
            email: user.email,
            tokenHash,
            expiresAt,
        });

        const baseUrl = process.env.APP_BASE_URL;

        if (!baseUrl) {
            await repository.deleteEmailVerificationToken(tokenHash);
            throw new Error("APP_BASE_URL is not configured");
        }

        const verificationUrl = new URL(
            "/verify-email",
            baseUrl,
        );

        verificationUrl.searchParams.set("token", token);

        try {
            await emailSender.sendVerificationEmail({
                to: user.email,
                verificationUrl: verificationUrl.toString(),
                expiresAt,
            });
        } catch (error) {
            await repository.deleteEmailVerificationToken(tokenHash);
            throw error;
        }

        return { success: true };
    };
}