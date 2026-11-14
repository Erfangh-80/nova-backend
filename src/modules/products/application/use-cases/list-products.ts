import type {
    ListProductsQuery,
    ProductRepository,
} from "../ports/product.repository.js";

export function listProducts(repository: ProductRepository) {
    return (query: ListProductsQuery) => {
        return repository.list(query);
    };
}