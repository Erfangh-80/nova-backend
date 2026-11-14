import type {
    CategoryRepository,
    CreateCategoryData,
} from "../ports/category.repository.js";

export function createCategory(repository: CategoryRepository) {
    return (data: CreateCategoryData) => repository.create(data);
}