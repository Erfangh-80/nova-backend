import type { CategoryRepository } from "../ports/category.repository.js";

export function getCategory(repository: CategoryRepository) {
    return async (id: string) => {
        const category = await repository.findById(id);

        return category
            ? { success: true as const, category }
            : {
                success: false as const,
                reason: "CATEGORY_NOT_FOUND" as const,
            };
    };
}

export function getCategoryBySlug(repository: CategoryRepository) {
    return async (slug: string) => {
        const category = await repository.findBySlug(slug);

        return category
            ? { success: true as const, category }
            : {
                success: false as const,
                reason: "CATEGORY_NOT_FOUND" as const,
            };
    };
}