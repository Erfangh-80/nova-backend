import type { FavoriteRepository } from "../ports/favorite.repository.js";

export function listFavorites(repository: FavoriteRepository) {
    return (userId: string) => {
        return repository.listByUserId(userId);
    };
}