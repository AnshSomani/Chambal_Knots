import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { addressIdParamSchema, createAddressSchema } from './schema.js';
import * as addressController from './controller.js';

export const addressesRouter = Router();

addressesRouter.use(requireAuth);

addressesRouter.get('/', addressController.list);
addressesRouter.post('/', validate(createAddressSchema), addressController.create);
addressesRouter.delete('/:id', validate(addressIdParamSchema), addressController.remove);
