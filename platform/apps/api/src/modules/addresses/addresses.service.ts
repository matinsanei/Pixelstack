import { addressesRepository } from './addresses.repository.js';
import { logger } from '../../utils/logger.js';
import type { CreateAddressDto } from './dto/create-address.dto.js';
import type { UpdateAddressDto } from './dto/update-address.dto.js';

/**
 * Map the storefront DTO (Iranian shape) onto the `addresses` table columns.
 * `exactAddress` → address_line1; `firstName`/`lastName` → first_name/last_name
 * and a combined full_name (legacy column). Unknown/empty fields are stored as
 * NULL so the address list never saves garbage.
 */
function toColumns(d: CreateAddressDto): any {
  const fullName = d.fullName || [d.firstName, d.lastName].filter(Boolean).join(' ').trim() || null;
  return {
    type: d.type,
    isDefault: d.isDefault ?? false,
    label: d.label || fullName || null,
    fullName,
    firstName: d.firstName || null,
    lastName: d.lastName || null,
    phone: d.phone || null,
    country: d.country || 'IR',
    province: d.province || null,
    city: d.city || null,
    district: d.district || null,
    postalCode: d.postalCode || null,
    addressLine1: d.exactAddress || d.addressLine1 || null,
    addressLine2: d.addressLine2 || null,
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
    notes: d.notes || null,
  };
}

/** Same mapping but only for keys actually present (used for PATCH). */
function toColumnsPartial(d: UpdateAddressDto): any {
  const cols: Record<string, unknown> = {};
  if (d.type !== undefined) cols.type = d.type;
  if (d.isDefault !== undefined) cols.isDefault = d.isDefault;
  if (d.firstName !== undefined || d.lastName !== undefined || d.fullName !== undefined) {
    cols.fullName = d.fullName || [d.firstName, d.lastName].filter(Boolean).join(' ').trim() || null;
    if (d.firstName !== undefined) cols.firstName = d.firstName || null;
    if (d.lastName !== undefined) cols.lastName = d.lastName || null;
  }
  if (d.label !== undefined) cols.label = d.label || null;
  if (d.phone !== undefined) cols.phone = d.phone || null;
  if (d.country !== undefined) cols.country = d.country || 'IR';
  if (d.province !== undefined) cols.province = d.province || null;
  if (d.city !== undefined) cols.city = d.city || null;
  if (d.district !== undefined) cols.district = d.district || null;
  if (d.postalCode !== undefined) cols.postalCode = d.postalCode || null;
  if (d.exactAddress !== undefined || d.addressLine1 !== undefined) {
    cols.addressLine1 = d.exactAddress || d.addressLine1 || null;
  }
  if (d.addressLine2 !== undefined) cols.addressLine2 = d.addressLine2 || null;
  if (d.latitude !== undefined) cols.latitude = d.latitude;
  if (d.longitude !== undefined) cols.longitude = d.longitude;
  if (d.notes !== undefined) cols.notes = d.notes || null;
  return cols;
}

export class AddressesService {
  async listAddresses(userId: string): Promise<any[]> {
    logger.info(`[Addresses] Listing addresses for user ${userId}`);
    return addressesRepository.findAllByUserId(userId);
  }

  async getAddress(id: string, userId: string): Promise<any> {
    const address = await addressesRepository.findByIdAndUserId(id, userId);
    if (!address) {
      const err: any = new Error('Address not found');
      err.statusCode = 404;
      throw err;
    }
    return address;
  }

  async createAddress(userId: string, data: CreateAddressDto) {
    logger.info(`[Addresses] Creating address for user ${userId}`);
    return addressesRepository.create(userId, toColumns(data));
  }

  async updateAddress(id: string, userId: string, data: UpdateAddressDto) {
    const existing = await addressesRepository.findByIdAndUserId(id, userId);
    if (!existing) {
      const err: any = new Error('Address not found');
      err.statusCode = 404;
      throw err;
    }
    return addressesRepository.update(id, toColumnsPartial(data));
  }

  async deleteAddress(id: string, userId: string) {
    const existing = await addressesRepository.findByIdAndUserId(id, userId);
    if (!existing) {
      const err: any = new Error('Address not found');
      err.statusCode = 404;
      throw err;
    }
    return addressesRepository.delete(id);
  }

  async setDefault(id: string, userId: string) {
    const existing = await addressesRepository.findByIdAndUserId(id, userId);
    if (!existing) {
      const err: any = new Error('Address not found');
      err.statusCode = 404;
      throw err;
    }
    return addressesRepository.setDefault(id, userId);
  }

  async validateAddress(data: Partial<CreateAddressDto>) {
    const issues: string[] = [];
    if (!data.addressLine1) issues.push('addressLine1 is required');
    if (!data.city) issues.push('city is required');
    if (!data.country) issues.push('country is required');
    return {
      valid: issues.length === 0,
      issues,
    };
  }
}

export const addressesService = new AddressesService();
