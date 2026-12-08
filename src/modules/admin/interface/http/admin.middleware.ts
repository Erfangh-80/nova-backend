import type {
    NextFunction,
    Request,
    Response,
} from "express";

import { prisma } from "../../../../config/prisma/prisma.js";

export async function adminMiddleware(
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
                role: true,
                isActive: true,
            },
        });

        if (!user || !user.isActive) {
            res.status(401).json({
                error: {
                    code: "UNAUTHORIZED",
                },
            });
            return;
        }

        if (user.role !== "ADMIN") {
            res.status(403).json({
                error: {
                    code: "FORBIDDEN",
                    message: "Administrator access required.",
                },
            });
            return;
        }

        next();
    } catch (error) {
        next(error);
    }
}