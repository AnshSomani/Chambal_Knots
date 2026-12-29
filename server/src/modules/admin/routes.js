import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { validate } from '../../middleware/validate.js';
import {
  createProductSchema,
  createVariantSchema,
  deleteProductSchema,
  deleteVariantSchema,
  listAdminOrdersSchema,
  signUploadSchema,
  updateOrderStatusSchema,
  updateProductSchema,
  updateSettingsSchema,
  updateVariantSchema,
} from './schema.js';
import * as adminController from './controller.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.post('/uploads/sign', validate(signUploadSchema), adminController.signUpload);

adminRouter.get('/products', adminController.listProducts);
adminRouter.post('/products', validate(createProductSchema), adminController.createProduct);
adminRouter.patch('/products/:id', validate(updateProductSchema), adminController.updateProduct);
adminRouter.delete('/products/:id', validate(deleteProductSchema), adminController.deleteProduct);

adminRouter.post(
  '/products/:productId/variants',
  validate(createVariantSchema),
  adminController.createVariant,
);
adminRouter.patch(
  '/variants/:variantId',
  validate(updateVariantSchema),
  adminController.updateVariant,
);
adminRouter.delete(
  '/variants/:variantId',
  validate(deleteVariantSchema),
  adminController.deleteVariant,
);

adminRouter.get('/orders', validate(listAdminOrdersSchema), adminController.listOrders);
adminRouter.patch(
  '/orders/:id/status',
  validate(updateOrderStatusSchema),
  adminController.updateOrderStatus,
);
adminRouter.patch('/settings', validate(updateSettingsSchema), adminController.updateSettings);
