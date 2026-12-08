import type {
    DashboardRepository,
} from "../ports/dashboard.repository.js";

export function createGetDashboardStats(
    dashboardRepository: DashboardRepository,
) {
    return async () => {
        return dashboardRepository.getStats();
    };
}