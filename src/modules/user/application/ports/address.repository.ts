import type { Address } from "../../domain/entities/address.entity.js";

export interface CreateAddressData {
    title: string;
    receiverName: string;
    receiverPhone: string;
    province: string;
    city: string;
    address: string;
    postalCode: string;
    unit?: string | null;
    plaque?: string | null;
    isDefault?: boolean;
}

export type UpdateAddressData = Partial<CreateAddressData>;

export interface AddressRepository {
    create(userId: string, data: CreateAddressData): Promise<Address>;

    list(userId: string): Promise<Address[]>;

    findById(userId: string, addressId: string): Promise<Address | null>;

    update(
        userId: string,
        addressId: string,
        data: UpdateAddressData,
    ): Promise<Address | null>;

    delete(userId: string, addressId: string): Promise<boolean>;

    setDefault(userId: string, addressId: string): Promise<Address | null>;
}