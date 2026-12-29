import { asyncHandler } from '../../utils/asyncHandler.js';
import * as catalogService from './service.js';

export const getCategories = asyncHandler(async (_req, res) => {
  const { data, cacheStatus } = await catalogService.getCategories();
  res.setHeader('X-Cache', cacheStatus);
  res.status(200).json(data);
});

export const getStoreStatus = asyncHandler(async (_req, res) => {
  const { data, cacheStatus } = await catalogService.getStoreStatus();
  res.setHeader('X-Cache', cacheStatus);
  res.status(200).json(data);
});

export const getProducts = asyncHandler(async (req, res) => {
  const { data, cacheStatus } = await catalogService.getProducts(req.validated.query);
  res.setHeader('X-Cache', cacheStatus);
  res.status(200).json(data);
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const { data, cacheStatus } = await catalogService.getProductBySlug(req.validated.params.slug);
  res.setHeader('X-Cache', cacheStatus);
  res.status(200).json(data);
});
