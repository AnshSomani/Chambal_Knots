import { asyncHandler } from '../../utils/asyncHandler.js';
import * as adminService from './service.js';

export const signUpload = asyncHandler(async (req, res) => {
  const params = adminService.signUpload(req.validated.body);
  res.status(200).json(params);
});

export const listProducts = asyncHandler(async (_req, res) => {
  const products = await adminService.listProducts();
  res.status(200).json({ products });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await adminService.createProduct(req.validated.body);
  res.status(201).json({ product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await adminService.updateProduct(req.validated.params.id, req.validated.body);
  res.status(200).json({ product });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const result = await adminService.deleteProduct(req.validated.params.id, {
    hard: req.validated.query?.hard ?? false,
  });
  res.status(200).json(result);
});

export const createVariant = asyncHandler(async (req, res) => {
  const variant = await adminService.createVariant(
    req.validated.params.productId,
    req.validated.body,
  );
  res.status(201).json({ variant });
});

export const updateVariant = asyncHandler(async (req, res) => {
  const variant = await adminService.updateVariant(
    req.validated.params.variantId,
    req.validated.body,
  );
  res.status(200).json({ variant });
});

export const deleteVariant = asyncHandler(async (req, res) => {
  const result = await adminService.deleteVariant(req.validated.params.variantId);
  res.status(200).json(result);
});

export const listOrders = asyncHandler(async (req, res) => {
  const result = await adminService.listOrders(req.validated.query);
  res.status(200).json(result);
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await adminService.updateOrderStatus(
    req.validated.params.id,
    req.validated.body,
  );
  res.status(200).json({ order });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await adminService.updateSettings(req.validated.body);
  res.status(200).json({ settings });
});
