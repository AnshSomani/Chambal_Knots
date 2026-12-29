import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { listProductsSchema, productSlugParamSchema } from './schema.js';
import * as catalogController from './controller.js';

export const catalogRouter = Router();

catalogRouter.get('/categories', catalogController.getCategories);
catalogRouter.get('/store/status', catalogController.getStoreStatus);
catalogRouter.get('/products', validate(listProductsSchema), catalogController.getProducts);
catalogRouter.get('/products/:slug', validate(productSlugParamSchema), catalogController.getProductBySlug);
