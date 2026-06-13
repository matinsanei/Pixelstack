import { addressesRepository } from './addresses.repository.js';
import { logger } from '../../utils/logger.js';
import type { CreateAddressDto } from './dto/create-address.dto.js';
import type { UpdateAddressDto } from './dto/update-address.dto.js';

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
    return addressesRepository.create(userId, data);
  }

  async updateAddress(id: string, userId: string, data: UpdateAddressDto) {
    const existing = await addressesRepository.findByIdAndUserId(id, userId);
    if (!existing) {
      const err: any = new Error('Address not found');
      err.statusCode = 404;
      throw err;
    }
    return addressesRepository.update(id, data);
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
