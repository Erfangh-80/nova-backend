import type { FavoriteRepository } from "../ports/favorite.repository.js";

export function addFavorite(repository: FavoriteRepository) {
    return (userId: string, productId: string) => {
        return repository.add(userId, productId);
    };
}