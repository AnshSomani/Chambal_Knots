import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { checkoutRateLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { checkoutSchema, orderIdParamSchema, verifyPaymentSchema } from './schema.js';
import * as ordersController from './controller.js';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.post('/checkout', checkoutRateLimiter, validate(checkoutSchema), ordersController.checkout);
ordersRouter.post('/verify', validate(verifyPaymentSchema), ordersController.verify);
ordersRouter.get('/', ordersController.listMine);
ordersRouter.get('/:id', validate(orderIdParamSchema), ordersController.getMine);
