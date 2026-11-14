import type {
    CategoryRepository,
    ListCategoriesQuery,
} from "../ports/category.repository.js";

export function listCategories(repository: CategoryRepository) {
    return (query: ListCategoriesQuery) => repository.list(query);
}