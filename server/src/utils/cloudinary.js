import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export const ALLOWED_FOLDER_REGEX = /^chambal-knots(\/[a-zA-Z0-9_-]+)*$/;
export const DEFAULT_UPLOAD_FOLDER = 'chambal-knots/products';

function assertCloudinaryConfigured() {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError(
      503,
      'Cloudinary media uploads are not configured on this server.',
      'MEDIA_SERVICE_UNCONFIGURED',
    );
  }
}

export function generateUploadSignature({ folder = DEFAULT_UPLOAD_FOLDER } = {}) {
  assertCloudinaryConfigured();

  if (!ALLOWED_FOLDER_REGEX.test(folder)) {
    throw new AppError(
      400,
      'Invalid Cloudinary upload folder. Must start with chambal-knots and contain no traversal segments.',
      'INVALID_UPLOAD_FOLDER',
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = 'jpg,jpeg,png,webp';

  const paramsToSign = {
    allowed_formats: allowedFormats,
    folder,
    timestamp,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET);

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    folder,
    allowedFormats,
    signature,
  };
}
