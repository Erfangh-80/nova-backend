export interface EmailVerificationTarget {
    id: string;
    email: string;
    emailVerifiedAt: Date | null;
}

export interface CreateEmailVerificationTokenInput {
    userId: string;
    email: string;
    tokenHash: string;
    expiresAt: Date;
}

export type VerifyEmailTokenResult =
    | { success: true; userId: string }
    | {
        success: false;
        reason:
        | "INVALID_TOKEN"
        | "TOKEN_EXPIRED"
        | "EMAIL_ALREADY_VERIFIED";
    };

export interface UserSecurityRepository {
    findPasswordHash(userId: string): Promise<string | null>;

    updatePasswordAndRevokeSessions(
        userId: string,
        passwordHash: string,
        now: Date,
    ): Promise<boolean>;

    findEmailVerificationTarget(
        userId: string,
    ): Promise<EmailVerificationTarget | null>;

    createEmailVerificationToken(
        input: CreateEmailVerificationTokenInput,
    ): Promise<void>;

    deleteEmailVerificationToken(tokenHash: string): Promise<void>;

    verifyEmailToken(
        tokenHash: string,
        now: Date,
    ): Promise<VerifyEmailTokenResult>;
}