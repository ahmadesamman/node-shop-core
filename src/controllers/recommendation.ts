import { Request, Response } from 'express';
import { ProductModel } from '../models/product';
import { OrderModel } from '../models/order';
import { ReviewModel } from '../models/review';

export const getUserRecommendations = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.user?._id;
  if (!userId) return res.status(401).json({ status: 'fail', message: 'Not authenticated' });

  const orders = await OrderModel.find({ user: userId }).lean();
  const reviewed = await ReviewModel.find({ user: userId }).lean();
  const productIds = [
    ...new Set([
      ...orders.flatMap((o) => o.items.map((i) => String(i.product))),
      ...reviewed.map((r) => String(r.product)),
    ]),
  ];
  const userProducts = await ProductModel.find({ _id: { $in: productIds } }).lean();
  const categories = [
    ...new Set(userProducts.flatMap((p) => (p.categories || []).map((c) => String(c))))
  ];
  const tags = [
    ...new Set(userProducts.flatMap((p) => (p.tags || [])))
  ];
  const recs = await ProductModel.find({
    $or: [
      { categories: { $in: categories } },
      { tags: { $in: tags } },
    ],
    _id: { $nin: productIds },
    archived: { $ne: true },
  })
    .limit(10)
    .lean();
  res.json({ status: 'success', data: { recommendations: recs } });
};

export const getPopularProducts = async (req: Request, res: Response) => {
  const top = await OrderModel.aggregate([
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        totalSold: { $sum: '$items.quantity' },
      },
    },
    { $sort: { totalSold: -1 } },
    { $limit: 10 },
  ]);
  const products = await ProductModel.find({ _id: { $in: top.map((t) => t._id) } }).lean();
  res.json({ status: 'success', data: { popular: products } });
};
