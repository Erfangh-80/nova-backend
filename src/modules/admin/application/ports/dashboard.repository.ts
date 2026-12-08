export interface DashboardStats {
    users: {
        total: number;
        active: number;
        inactive: number;
    };
    products: {
        total: number;
        active: number;
        inactive: number;
        draft: number;
        published: number;
    };
    categories: {
        total: number;
    };
}

export interface DashboardRepository {
    getStats(): Promise<DashboardStats>;
}