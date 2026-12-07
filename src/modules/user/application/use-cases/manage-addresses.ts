import type {
    AddressRepository,
    CreateAddressData,
    UpdateAddressData,
} from "../ports/address.repository.js";

export function createManageAddresses(
    repository: AddressRepository,
) {
    return {
        create(userId: string, data: CreateAddressData) {
            return repository.create(userId, data);
        },

        list(userId: string) {
            return repository.list(userId);
        },

        get(userId: string, addressId: string) {
            return repository.findById(userId, addressId);
        },

        update(
            userId: string,
            addressId: string,
            data: UpdateAddressData,
        ) {
            return repository.update(userId, addressId, data);
        },

        delete(userId: string, addressId: string) {
            return repository.delete(userId, addressId);
        },

        setDefault(userId: string, addressId: string) {
            return repository.setDefault(userId, addressId);
        },
    };
}