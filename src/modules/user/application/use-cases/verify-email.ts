import { createHash } from "node:crypto";

import type { UserSecurityRepository } from "../ports/user-security.repository.js";

export function createVerifyEmail(
    repository: UserSecurityRepository,
) {
    return async (token: string) => {
        const tokenHash = createHash("sha256")
            .update(token)
            .digest("hex");

        return repository.verifyEmailToken(
            tokenHash,
            new Date(),
        );
    };
}