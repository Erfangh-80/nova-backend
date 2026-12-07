import { z } from "zod";

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
    confirmNewPassword: z.string().min(8).max(128),
}).strict().refine(
    (data) => data.newPassword === data.confirmNewPassword,
    {
        path: ["confirmNewPassword"],
        message: "Passwords do not match",
    },
);

export const verifyEmailSchema = z.object({
    token: z.string().min(32).max(256),
}).strict();

export type ChangePasswordBody = z.infer<typeof changePasswordSchema>;