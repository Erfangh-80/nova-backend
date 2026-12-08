import type {
    NextFunction,
    Request,
    Response,
} from "express";

import type {
    createGetDashboardStats,
} from "../../application/use-cases/get-dashboard-stats.js";

export function createAdminDashboardController(
    getDashboardStats: ReturnType<
        typeof createGetDashboardStats
    >,
) {
    return {
        getStats: async (
            _req: Request,
            res: Response,
            next: NextFunction,
        ): Promise<void> => {
            try {
                const stats = await getDashboardStats();

                res.status(200).json({
                    data: stats,
                });
            } catch (error) {
                next(error);
            }
        },
    };
}