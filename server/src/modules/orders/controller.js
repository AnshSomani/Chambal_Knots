import { asyncHandler } from '../../utils/asyncHandler.js';
import * as ordersService from './service.js';

export const checkout = asyncHandler(async (req, res) => {
  const result = await ordersService.checkout(req.user.id, req.validated.body);
  res.status(201).json(result);
});

export const verify = asyncHandler(async (req, res) => {
  const result = await ordersService.verifyPayment(req.user.id, req.validated.body);
  res.status(200).json(result);
});

export const listMine = asyncHandler(async (req, res) => {
  const orders = await ordersService.listMyOrders(req.user.id);
  res.status(200).json({ orders });
});

export const getMine = asyncHandler(async (req, res) => {
  const order = await ordersService.getMyOrder(req.user.id, req.validated.params.id);
  res.status(200).json({ order });
});
