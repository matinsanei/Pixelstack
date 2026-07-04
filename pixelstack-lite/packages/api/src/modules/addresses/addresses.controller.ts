import { Request, Response, NextFunction } from 'express';
import { addressesService } from './addresses.service.js';
import { CreateAddressSchema } from './dto/create-address.dto.js';
import { UpdateAddressSchema } from './dto/update-address.dto.js';
/*
import { logger } from '../../utils/logger.js';
*/
//TODO: add some dev logs
export const listAddresses = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const data = await addressesService.listAddresses(userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getAddress = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    const data = await addressesService.getAddress(id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const createAddress = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreateAddressSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const data = await addressesService.createAddress(userId, parsed.data);

    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};


export const updateAddress = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    const parsed = UpdateAddressSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const data = await addressesService.updateAddress(id, userId, parsed.data);

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};


export const deleteAddress = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    await addressesService.deleteAddress(id, userId);
    res.status(200).json({ success: true, message: 'Address deleted' });
  } catch (error) {
    next(error);
  }
};

export const setDefaultAddress = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    const data = await addressesService.setDefault(id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const validateAddress = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await addressesService.validateAddress(req.body);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};


