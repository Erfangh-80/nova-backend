import type { User } from "../../domain/entities/user.entity.js";
import type { PublicUser, UserAuthenticationPort } from "./user-authentication.port.js";

export interface UpdateUserProfileData {
    firstName?: string;
    lastName?: string;
    address?: string;
    nationalCode?: string;
    postalCode?: string;
    email?: string;
    phone?: string;
}

export type UpdateUserProfileResult =
    | {
        success: true;
        user: PublicUser & {
            firstName: string | null;
            lastName: string | null;
            address: string | null;
            nationalCode: string | null;
            postalCode: string | null;
            phone: string | null;
            emailVerifiedAt: Date | null;
            updatedAt: Date;
        };
    }
    | {
        success: false;
        reason: "USER_NOT_FOUND" | "EMAIL_ALREADY_EXISTS";
    };

export type { PublicUser } from "./user-authentication.port.js";

export interface UserRepository extends UserAuthenticationPort {
    findById(id: string): Promise<User | null>;

    updateProfile(
        id: string,
        data: UpdateUserProfileData,
    ): Promise<UpdateUserProfileResult>;
}