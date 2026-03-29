import { Request, Response } from 'express';
import { CategoryService } from '../services/category';
import { catchAsync } from '../utils/catchAsync';
import { validateBody } from '../utils/validate';
import {
  createCategorySchema,
  addSubcategorySchema,
  updateCategorySchema,
} from '../schemas/category';
import AppError from '../utils/appError';

export const createCategory = [
  validateBody(createCategorySchema),
  catchAsync(async (req: Request, res: Response) => {
    const { name, slug, parent } = req.body;
    const cat = await CategoryService.createCategory({ name, slug, parent });
    res.status(201).json({ status: 'success', data: { category: cat } });
  }),
];

export const addSubcategory = [
  validateBody(addSubcategorySchema),
  catchAsync(async (req: Request, res: Response) => {
    const { parentId, subcategoryId } = req.body;
    const sub = await CategoryService.addSubcategory(parentId, subcategoryId);
    res.json({ status: 'success', data: { subcategory: sub } });
  }),
];

export const listCategories = catchAsync(async (req: Request, res: Response) => {
  const cats = await CategoryService.getAll();
  res.json({ status: 'success', data: { categories: cats } });
});

export const updateCategory = [
  validateBody(updateCategorySchema),
  catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updates = req.body;
    const updated = await CategoryService.updateCategory(id, updates);
    if (!updated) throw new AppError('Category not found.', 404);
    res.json({ status: 'success', data: { category: updated } });
  }),
];

export const deleteCategory = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  await CategoryService.deleteCategory(id);
  res.status(204).send();
});
