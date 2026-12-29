import { asyncHandler } from '../../utils/asyncHandler.js';
import * as cartService from './service.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.id);
  res.status(200).json(cart);
});

export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addItem(req.user.id, req.validated.body);
  res.status(201).json(cart);
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateItem(
    req.user.id,
    req.validated.params.variantId,
    req.validated.body,
  );
  res.status(200).json(cart);
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user.id, req.validated.params.variantId);
  res.status(200).json(cart);
});

export const mergeCart = asyncHandler(async (req, res) => {
  const result = await cartService.mergeCart(req.user.id, req.validated.body.items);
  res.status(200).json(result);
});
