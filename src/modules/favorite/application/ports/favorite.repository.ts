import type { Favorite } from "../../domain/entities/favorite.entity.js";

export type AddFavoriteResult =
    | {
        success: true;
        favorite: Favorite;
    }
    | {
        success: false;
        reason: "PRODUCT_NOT_FOUND" | "FAVORITE_ALREADY_EXISTS";
    };

export interface FavoriteRepository {
    add(
        userId: string,
        productId: string,
    ): Promise<AddFavoriteResult>;

    listByUserId(userId: string): Promise<Favorite[]>;

    remove(
        userId: string,
        productId: string,
    ): Promise<boolean>;
}