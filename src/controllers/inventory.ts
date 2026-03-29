import { Request, Response } from 'express';
import { ProductModel } from '../models/product';
import AppError from '../utils/appError';

export const getLowStockProducts = async (req: Request, res: Response) => {
  const threshold = Number(req.query.threshold) || 5;
  const products = await ProductModel.find({
    $or: [
      { stock: { $lte: threshold } },
      { 'variants.stock': { $lte: threshold } },
    ],
  }).lean();
  res.json({ status: 'success', data: { products, threshold } });
};

export const bulkUpdateStock = async (req: Request, res: Response) => {
  const updates = req.body.updates;
  if (!Array.isArray(updates) || updates.length === 0) {
    throw new AppError('No updates provided', 400);
  }
  const bulkOps = updates.map((u: any) => {
    if (u.variantId) {
      return {
        updateOne: {
          filter: { _id: u.productId, 'variants._id': u.variantId },
          update: { $set: { 'variants.$.stock': u.stock } },
        },
      };
    } else {
      return {
        updateOne: {
          filter: { _id: u.productId },
          update: { $set: { stock: u.stock } },
        },
      };
    }
  });
  const result = await ProductModel.bulkWrite(bulkOps);
  res.json({ status: 'success', data: { result } });
};

export const getInventoryReport = async (req: Request, res: Response) => {
  const totalProducts = await ProductModel.countDocuments();
  const lowStock = await ProductModel.countDocuments({ $or: [ { stock: { $lte: 5 } }, { 'variants.stock': { $lte: 5 } } ] });
  const outOfStock = await ProductModel.countDocuments({ $or: [ { stock: 0 }, { 'variants.stock': 0 } ] });
  const totalStockAgg = await ProductModel.aggregate([
    { $project: {
      total: { $add: [
        { $ifNull: ['$stock', 0] },
        { $sum: { $ifNull: ['$variants.stock', []] } },
      ] },
    } },
    { $group: { _id: null, totalStock: { $sum: '$total' } } },
  ]);
  const totalStock = totalStockAgg[0]?.totalStock || 0;
  res.json({ status: 'success', data: { totalProducts, totalStock, lowStock, outOfStock } });
};
