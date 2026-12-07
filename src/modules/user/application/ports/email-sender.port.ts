export interface SendVerificationEmailInput {
    to: string;
    verificationUrl: string;
    expiresAt: Date;
}

export interface EmailSender {
    sendVerificationEmail(
        input: SendVerificationEmailInput,
    ): Promise<void>;
}