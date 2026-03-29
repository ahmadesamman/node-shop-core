import { Address } from '../models/address';
import AppError from '../utils/appError';

const ALLOWED_ADDRESS_FIELDS = [
  'line1',
  'line2',
  'street',
  'city',
  'state',
  'zip',
  'postalCode',
  'country',
  'phone',
  'label',
  'isDefault',
];

function pickAllowed(data: any) {
  const out: Record<string, any> = {};
  if (!data || typeof data !== 'object') return out;
  for (const k of ALLOWED_ADDRESS_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, k)) {
      out[k] = data[k];
    }
  }
  return out;
}

export const AddressService = {
  async getAddressesByUser(userId: string, opts?: { page?: number; limit?: number }) {
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.max(1, Math.min(opts?.limit ?? 100, 1000));
    const skip = (page - 1) * limit;

    const addresses = await Address.find({ user: userId }).skip(skip).limit(limit).lean();
    return addresses;
  },

  async getAddressById(addressId: string, userId?: string) {
    if (userId) {
      return Address.findOne({ _id: addressId, user: userId }).lean();
    }
    return Address.findById(addressId).lean();
  },

  async createAddress(userId: string, data: any) {
    const allowed = pickAllowed(data);
    const address = await Address.create({ user: userId, ...allowed });
    return address.toObject ? address.toObject() : address;
  },

  async updateAddress(addressId: string, userId: string, data: any) {
    const address = await Address.findOne({ _id: addressId, user: userId });
    if (!address) throw new AppError('Address not found', 404);

    const allowed = pickAllowed(data);
    Object.assign(address, allowed);

    const saved = await address.save();
    return saved.toObject ? saved.toObject() : saved;
  },

  async deleteAddress(addressId: string, userId: string) {
    const address = await Address.findOne({ _id: addressId, user: userId });
    if (!address) throw new AppError('Address not found', 404);
    await address.deleteOne();
  },
};
