import { asyncHandler } from '../../utils/asyncHandler.js';
import * as addressService from './service.js';

export const list = asyncHandler(async (req, res) => {
  const addresses = await addressService.listAddresses(req.user.id);
  res.status(200).json({ addresses });
});

export const create = asyncHandler(async (req, res) => {
  const address = await addressService.createAddress(req.user.id, req.validated.body);
  res.status(201).json({ address });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await addressService.deleteAddress(req.user.id, req.validated.params.id);
  res.status(200).json({
    message: 'Address deleted.',
    ...result,
  });
});
