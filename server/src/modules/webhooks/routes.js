import { Router } from 'express';
import { handleRazorpayWebhook } from './controller.js';

export const webhooksRouter = Router();

webhooksRouter.post('/razorpay', handleRazorpayWebhook);
