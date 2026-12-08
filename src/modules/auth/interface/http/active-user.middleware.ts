import type {
    NextFunction,
    Request,
    Response,
} from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

export async function activeUserMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    try {
        if (!req.auth?.id) {
            res.status(401).json({
                error: {
                    code: "UNAUTHORIZED",
                },
            });
            return;
        }

        const user = await prisma.user.findUnique({
            where: {
                id: req.auth.id,
            },
            select: {
                isActive: true,
            },
        });

        // Allow the controller to handle missing users.
        // For example, GET /users/me must return USER_NOT_FOUND.
        if (!user) {
            next();
            return;
        }

        if (!user.isActive) {
            res.status(401).json({
                error: {
                    code: "ACCOUNT_DISABLED",
                    message: "Your account is disabled.",
                },
            });
            return;
        }

        next();
    } catch (error) {
        next(error);
    }
}