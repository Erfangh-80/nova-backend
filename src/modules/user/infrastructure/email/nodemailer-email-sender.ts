import nodemailer from "nodemailer";
import { EmailSender } from "../../application/ports/email-sender.port.js";

export const nodemailerEmailSender: EmailSender = {
    async sendVerificationEmail(input) {
        const host = process.env.SMTP_HOST;
        const port = Number(process.env.SMTP_PORT ?? 587);
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;
        const from = process.env.EMAIL_FROM;

        // در محیط توسعه، اگر SMTP تنظیم نشده باشد،
        // لینک در ترمینال چاپ می‌شود.
        if (!host || !from) {
            if (process.env.NODE_ENV === "production") {
                throw new Error("SMTP configuration is required in production");
            }

            console.info("Email verification link:", input.verificationUrl);
            return;
        }

        const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: user && pass
                ? { user, pass }
                : undefined,
        });

        await transporter.sendMail({
            from,
            to: input.to,
            subject: "Verify your Nova account",
            text: [
                "Please verify your email address.",
                input.verificationUrl,
                `This link expires at: ${input.expiresAt.toISOString()}`,
            ].join("\n"),
            html: `
                <h2>Verify your email address</h2>
                <p>Click the link below to verify your Nova account:</p>
                <p><a href="${input.verificationUrl}">Verify Email</a></p>
                <p>This link expires in 24 hours.</p>
            `,
        });
    },
};
