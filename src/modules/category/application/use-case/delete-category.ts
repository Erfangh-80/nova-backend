import type { CategoryRepository } from "../ports/category.repository.js";

export function deleteCategory(repository: CategoryRepository) {
    return (id: string) => repository.delete(id);
}