import type { PasswordHasher } from "../../../auth/application/ports/password-hasher.js";
import type { UserSecurityRepository } from "../ports/user-security.repository.js";

export interface ChangePasswordInput {
    currentPassword: string;
    newPassword: string;
}

export type ChangePasswordResult =
    | { success: true }
    | {
        success: false;
        reason:
        | "USER_NOT_FOUND"
        | "INVALID_CURRENT_PASSWORD"
        | "SAME_PASSWORD";
    };

export function createChangePassword(
    repository: UserSecurityRepository,
    passwordHasher: PasswordHasher,
) {
    return async (
        userId: string,
        input: ChangePasswordInput,
    ): Promise<ChangePasswordResult> => {
        const currentHash = await repository.findPasswordHash(userId);

        if (!currentHash) {
            return { success: false, reason: "USER_NOT_FOUND" };
        }

        const valid = await passwordHasher.verify(
            currentHash,
            input.currentPassword,
        );

        if (!valid) {
            return {
                success: false,
                reason: "INVALID_CURRENT_PASSWORD",
            };
        }

        const samePassword = await passwordHasher.verify(
            currentHash,
            input.newPassword,
        );

        if (samePassword) {
            return { success: false, reason: "SAME_PASSWORD" };
        }

        const newHash = await passwordHasher.hash(input.newPassword);

        const updated = await repository.updatePasswordAndRevokeSessions(
            userId,
            newHash,
            new Date(),
        );

        if (!updated) {
            return { success: false, reason: "USER_NOT_FOUND" };
        }

        return { success: true };
    };
}