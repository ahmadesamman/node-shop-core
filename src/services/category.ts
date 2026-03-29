import { CategoryModel } from '../models/category';
import mongoose, { Types } from 'mongoose';
import AppError from '../utils/appError';

function toObjectId(id?: string | null): Types.ObjectId | null {
  if (!id) return null;
  if (Types.ObjectId.isValid(id) && !(id as any)._bsontype) {
    return new Types.ObjectId(id);
  }
  try {
    return new Types.ObjectId(String(id));
  } catch {
    return null;
  }
}

async function isAncestor(potentialAncestorId: string, categoryId: string) {
  let current = await CategoryModel.findById(categoryId).select('parent').lean();
  const limit = 1000;
  let steps = 0;
  while (current && current.parent) {
    if (String(current.parent) === String(potentialAncestorId)) return true;
    current = await CategoryModel.findById(current.parent).select('parent').lean();
    steps++;
    if (steps > limit) break;
  }
  return false;
}

export const CategoryService = {
  async createCategory({
    name,
    slug,
    parent,
  }: {
    name: string;
    slug: string;
    parent?: string | null;
  }) {
    const existing = await CategoryModel.findOne({ slug }).lean();
    if (existing) {
      throw new AppError('Category slug already exists.', 409);
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      if (parent) {
        const parentCat = await CategoryModel.findById(parent).session(session);
        if (!parentCat) {
          throw new AppError('Parent category not found.', 404);
        }
      }

      const parentObj = toObjectId(parent);

      const catDoc = await CategoryModel.create([{ name, slug, parent: parentObj }], { session });
      const cat = catDoc[0];

      if (parentObj) {
        await CategoryModel.findByIdAndUpdate(
          parentObj,
          { $push: { children: cat._id } },
          { session },
        ).exec();
      }

      await session.commitTransaction();
      session.endSession();
      return cat;
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      throw err;
    }
  },

  async addSubcategory(parentId: string, subcategoryId: string) {
    if (String(parentId) === String(subcategoryId)) {
      throw new AppError('Cannot add category as a subcategory of itself.', 400);
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const parentCat = await CategoryModel.findById(parentId).session(session);
      if (!parentCat) throw new AppError('Parent category not found.', 404);

      const subcat = await CategoryModel.findById(subcategoryId).session(session);
      if (!subcat) throw new AppError('Subcategory not found.', 404);

      const parentIsDescendant = await isAncestor(subcategoryId, parentId);
      if (parentIsDescendant) {
        throw new AppError('Cannot add subcategory: would create a cycle.', 400);
      }

      if ((parentCat.children ?? []).map(String).includes(String(subcategoryId)) === false) {
        await CategoryModel.findByIdAndUpdate(
          parentId,
          { $push: { children: subcategoryId } },
          { session },
        ).exec();
      }

      const updatedSub = await CategoryModel.findByIdAndUpdate(
        subcategoryId,
        { $set: { parent: parentId } },
        { new: true, session },
      ).exec();

      await session.commitTransaction();
      session.endSession();
      return updatedSub;
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      throw err;
    }
  },

  async getAll() {
    return CategoryModel.find().lean();
  },

  async updateCategory(id: string, data: any) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const cat = await CategoryModel.findById(id).session(session);
      if (!cat) {
        await session.abortTransaction();
        session.endSession();
        return null;
      }

      if (Object.prototype.hasOwnProperty.call(data, 'parent')) {
        const newParent = data.parent ?? null;
        const oldParent = cat.parent ? String(cat.parent) : null;
        const newParentStr = newParent ? String(newParent) : null;

        if (newParentStr && String(newParentStr) === String(id)) {
          throw new AppError('Category cannot be parent of itself.', 400);
        }

        if (newParentStr) {
          const parentExists = await CategoryModel.findById(newParentStr).session(session);
          if (!parentExists) throw new AppError('New parent category not found.', 404);

          const newParentIsDescendant = await isAncestor(id, newParentStr);
          if (newParentIsDescendant) {
            throw new AppError('Cannot set parent: would create a cycle.', 400);
          }
        }

        if (oldParent && oldParent !== newParentStr) {
          await CategoryModel.findByIdAndUpdate(
            oldParent,
            { $pull: { children: id } },
            { session },
          ).exec();
        }
        if (newParentStr && oldParent !== newParentStr) {
          await CategoryModel.findByIdAndUpdate(
            newParentStr,
            { $addToSet: { children: id } },
            { session },
          ).exec();
        }

        cat.parent = newParentStr ? toObjectId(newParentStr) : null;
      }

      const updatable = ['name', 'slug'];
      for (const key of updatable) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          (cat as any)[key] = data[key];
        }
      }

      const saved = await cat.save({ session });
      await session.commitTransaction();
      session.endSession();
      return saved;
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      throw err;
    }
  },

  async deleteCategory(id: string) {
    const cat = await CategoryModel.findById(id);
    if (!cat) throw new AppError('Category not found.', 404);

    if (cat.children && cat.children.length > 0) {
      throw new AppError(
        'Category has subcategories. Remove or reassign them before deleting.',
        400,
      );
    }

    if (cat.parent) {
      await CategoryModel.findByIdAndUpdate(cat.parent, { $pull: { children: id } }).exec();
    }

    await cat.deleteOne();
  },
};
