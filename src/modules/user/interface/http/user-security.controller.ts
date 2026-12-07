import type { Request, Response, NextFunction } from "express";

import { changePasswordSchema, verifyEmailSchema } from "./user-security.schemas.js";

type ChangePassword = (
    userId: string,
    input: {
        currentPassword: string;
        newPassword: string;
    },
) => Promise<
    | { success: true }
    | {
        success: false;
        reason:
        | "USER_NOT_FOUND"
        | "INVALID_CURRENT_PASSWORD"
        | "SAME_PASSWORD";
    }
>;

type RequestEmailVerification = (
    userId: string,
) => Promise<
    | { success: true }
    | {
        success: false;
        reason: "USER_NOT_FOUND" | "EMAIL_ALREADY_VERIFIED";
    }
>;

type VerifyEmail = (token: string) => Promise<{
    success: boolean;
    userId?: string;
    reason?: string;
}>;

function validationError(res: Response, details: unknown) {
    return res.status(400).json({
        error: {
            code: "VALIDATION_ERROR",
            details,
        },
    });
}

export function createUserSecurityController(
    changePassword: ChangePassword,
    requestEmailVerification: RequestEmailVerification,
    verifyEmail: VerifyEmail,
) {
    return {
        changePassword: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const parsed = changePasswordSchema.safeParse(req.body);

            if (!parsed.success) {
                return validationError(res, parsed.error.flatten());
            }

            try {
                const result = await changePassword(
                    req.auth!.id,
                    {
                        currentPassword: parsed.data.currentPassword,
                        newPassword: parsed.data.newPassword,
                    },
                );

                if (!result.success) {
                    const status =
                        result.reason === "USER_NOT_FOUND" ? 404 : 400;

                    return res.status(status).json({
                        error: { code: result.reason },
                    });
                }

                // Refresh cookie متعلق به مسیر /auth است.
                // باطل‌شدن نشست‌ها در دیتابیس قبلاً انجام شده است.
                res.clearCookie("refreshToken", {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    sameSite: "lax",
                    path: "/auth",
                });

                return res.status(204).end();
            } catch (error) {
                return next(error);
            }
        },

        requestEmailVerification: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            try {
                const result = await requestEmailVerification(req.auth!.id);

                if (!result.success) {
                    return res.status(
                        result.reason === "USER_NOT_FOUND" ? 404 : 409,
                    ).json({
                        error: { code: result.reason },
                    });
                }

                return res.status(202).json({
                    data: {
                        message: "Verification email sent",
                    },
                });
            } catch (error) {
                return next(error);
            }
        },

        verifyEmail: async (
            req: Request,
            res: Response,
            next: NextFunction,
        ) => {
            const parsed = verifyEmailSchema.safeParse(req.body);

            if (!parsed.success) {
                return validationError(res, parsed.error.flatten());
            }

            try {
                const result = await verifyEmail(parsed.data.token);

                if (!result.success) {
                    const status =
                        result.reason === "EMAIL_ALREADY_VERIFIED" ? 409 : 400;

                    return res.status(status).json({
                        error: {
                            code: result.reason ?? "INVALID_TOKEN",
                        },
                    });
                }

                return res.status(200).json({
                    data: {
                        emailVerified: true,
                    },
                });
            } catch (error) {
                return next(error);
            }
        },
    };
}