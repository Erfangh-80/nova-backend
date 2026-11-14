import type {
    CategoryRepository,
    UpdateCategoryData,
} from "../ports/category.repository.js";

export function updateCategory(repository: CategoryRepository) {
    return (id: string, data: UpdateCategoryData) =>
        repository.update(id, data);
}