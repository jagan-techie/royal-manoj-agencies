import multer from 'multer';
import path from 'path';
import { AppError } from './errorHandler.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME.has(file.mimetype) || !ALLOWED_EXT.has(ext)) {
      return cb(new AppError('Only JPG, PNG, and WEBP image files up to 5MB are allowed.', 400));
    }
    cb(null, true);
  },
});

export const uploadMultipleImages = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB each
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME.has(file.mimetype) || !ALLOWED_EXT.has(ext)) {
      return cb(new AppError('Only JPG, PNG, and WEBP image files up to 5MB each are allowed.', 400));
    }
    cb(null, true);
  },
});

export const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype !== 'application/pdf' || ext !== '.pdf') {
      return cb(new AppError('Only PDF catalog files up to 25MB are allowed.', 400));
    }
    cb(null, true);
  },
});

/** Verifies real binary magic bytes so spoofed MIME/extension uploads cannot pass. */
export function assertValidImageBuffer(buffer: Buffer, mimetype: string): void {
  if (!buffer || buffer.length < 12) {
    throw new AppError('Invalid or corrupted image file.', 400);
  }
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  const valid =
    (mimetype === 'image/jpeg' && isJpeg) ||
    (mimetype === 'image/png' && isPng) ||
    (mimetype === 'image/webp' && isWebp);

  if (!valid) {
    throw new AppError('Uploaded file content does not match a valid JPG, PNG, or WEBP image.', 400);
  }
}

/** Verifies real PDF file signature (%PDF-). */
export function assertValidPdfBuffer(buffer: Buffer): void {
  if (!buffer || buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new AppError('Uploaded file content is not a valid PDF document.', 400);
  }
}
