import { Request, Response } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import ProductModel from '../models/product';
import fs from 'fs/promises';

const uploadOptions = { resource_type: 'image', folder: 'products' } as const;

function uploadBufferToCloudinary(buffer: Buffer, options: typeof uploadOptions) {
  return new Promise<any>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error: any, result: any) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
}

export const uploadProductImages = catchAsync(async (req: Request, res: Response) => {
  const productId = req.params.productId;
  if (!productId) throw new AppError('productId parameter is required', 400);

  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const filesRaw =
    (req.files as Express.Multer.File[] | undefined) ||
    ((req as any).files as Express.Multer.File[] | undefined);

  const singleFile = (req as any).file as Express.Multer.File | undefined;
  const filesArr: Express.Multer.File[] = [];

  if (Array.isArray(filesRaw)) {
    filesArr.push(...filesRaw);
  } else if (filesRaw && typeof filesRaw === 'object') {
    for (const k of Object.keys(filesRaw as any)) {
      const v = (filesRaw as any)[k];
      if (Array.isArray(v)) filesArr.push(...v);
      else if (v && typeof v === 'object' && v.path) filesArr.push(v);
    }
  } else if (singleFile) {
    filesArr.push(singleFile);
  }

  if (!filesArr.length) {
    throw new AppError('No images provided', 400);
  }

  const MAX_FILES = Number(process.env.MAX_PRODUCT_IMAGES ?? 10);
  if (filesArr.length > MAX_FILES) {
    throw new AppError(`Too many files. Max ${MAX_FILES} allowed.`, 400);
  }

  for (const f of filesArr) {
    if (f.mimetype && !f.mimetype.startsWith('image/')) {
      throw new AppError('Only image files are allowed', 400);
    }
  }

  const uploadedResults: { public_id?: string; secure_url?: string; localPath?: string }[] = [];

  try {
    const uploadPromises = filesArr.map(async (file) => {
      const path = (file as any).path as string | undefined;
      if (path) {
        const result = await cloudinary.uploader.upload(path, uploadOptions as any);
        uploadedResults.push({
          public_id: result.public_id,
          secure_url: result.secure_url,
          localPath: path,
        });
        return result;
      }

      const buffer = (file as any).buffer as Buffer | undefined;
      if (buffer) {
        const result = await uploadBufferToCloudinary(buffer, uploadOptions);
        uploadedResults.push({ public_id: result.public_id, secure_url: result.secure_url });
        return result;
      }

      throw new AppError(
        'Uploaded file missing path or buffer; unsupported multer configuration.',
        400,
      );
    });

    const results = await Promise.all(uploadPromises);

    const imageUrls: string[] = [];
    for (const r of results) {
      if (!r || !r.secure_url) {
        throw new AppError('Failed to upload one or more images to Cloudinary', 500);
      }
      imageUrls.push(r.secure_url);
    }

    product.images = [...(product.images || []), ...imageUrls];
    await product.save();

    for (const uploaded of uploadedResults) {
      if (uploaded.localPath) {
        try {
          await fs.unlink(uploaded.localPath);
        } catch (err) {
          console.warn('Failed to delete local file:', uploaded.localPath, err);
        }
      }
    }

    res.status(200).json({ status: 'success', data: { images: product.images } });
  } catch (err) {
    if (uploadedResults.length > 0) {
      await Promise.all(
        uploadedResults.map(async (u) => {
          if (!u.public_id) return;
          try {
            await cloudinary.uploader.destroy(u.public_id, { resource_type: 'image' } as any);
          } catch (delErr) {
            console.warn('Failed to cleanup cloudinary public_id', u.public_id, delErr);
          }
        }),
      );
    }
    for (const uploaded of uploadedResults) {
      if (uploaded.localPath) {
        try {
          await fs.unlink(uploaded.localPath);
        } catch {}
      }
    }
    throw err;
  }
});
