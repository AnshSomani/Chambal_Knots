import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  addCartItemSchema,
  deleteCartItemSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from './schema.js';
import * as cartController from './controller.js';

export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', cartController.getCart);
cartRouter.post('/', validate(addCartItemSchema), cartController.addItem);
cartRouter.post('/merge', validate(mergeCartSchema), cartController.mergeCart);
cartRouter.patch('/:variantId', validate(updateCartItemSchema), cartController.updateItem);
cartRouter.delete('/:variantId', validate(deleteCartItemSchema), cartController.removeItem);
