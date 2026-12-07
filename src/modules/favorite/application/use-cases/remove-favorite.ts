import type { FavoriteRepository } from "../ports/favorite.repository.js";

export function removeFavorite(repository: FavoriteRepository) {
    return (userId: string, productId: string) => {
        return repository.remove(userId, productId);
    };
}