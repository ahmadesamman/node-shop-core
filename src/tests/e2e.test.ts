// src/tests/e2e.test.ts
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import productRoutes from '../routes/product';
import categoryRoutes from '../routes/category';
import cartRoutes from '../routes/cart';
import { ProductModel } from '../models/product';
import { CartModel } from '../models/cart';
import { OrderModel } from '../models/order';

jest.setTimeout(30000);

let mongod: MongoMemoryServer;
let app: express.Express;

beforeAll(async () => {
  // start in-memory mongo
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);

  // build a test app that mounts auth shim before routes
  app = express();
  app.use(express.json());

  // simple auth shim — sets req.user for all requests during tests
  app.use((req, res, next) => {
    (req as any).user = { id: 'test-user-id', email: 'tester@example.com' };
    next();
  });

  // mount actual routers from project
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/cart', cartRoutes);

  // simple health route
  app.get('/health', (req, res) => res.json({ ok: true }));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

afterEach(async () => {
  // clean DB between tests for isolation
  const models = mongoose.models;
  for (const m of Object.keys(models)) {
    await mongoose.models[m].deleteMany({});
  }
});

describe('E2E: categories, products, cart, checkout', () => {
  test('create category, add subcategory, create product, query & filter, cart flows, checkout', async () => {
    // 1) create main category
    const catRes = await request(app)
      .post('/api/categories')
      .send({ name: 'Clothing', slug: 'clothing' })
      .expect(201);

    const mainCat = catRes.body;
    expect(mainCat._id).toBeDefined();

    // 2) create subcategory
    const subRes = await request(app)
      .post('/api/categories')
      .send({ name: 'Tops', slug: 'tops', parent: mainCat._id })
      .expect(201);

    const subCat = subRes.body;
    expect(subCat._id).toBeDefined();

    // 3) verify add-sub endpoint (alternative path): create another sub and attach via add-sub
    const extraSubRes = await request(app)
      .post('/api/categories')
      .send({ name: 'Tees', slug: 'tees' })
      .expect(201);
    const teesCat = extraSubRes.body;

    await request(app)
      .post('/api/categories/add-sub')
      .send({ parentId: mainCat._id, subcategoryId: teesCat._id })
      .expect(200);

    // 4) create a product with variants (two variants: one M-blue (in stock), one L-red (out of stock))
    const productPayload = {
      name: 'Basic Tee',
      slug: 'basic-tee',
      basePrice: 20,
      categories: [mainCat._id, subCat._id],
      variants: [
        { color: 'blue', size: 'M', stock: 3, price: 22 },
        { color: 'red', size: 'L', stock: 0, price: 20 },
      ],
    };

    const prodRes = await request(app).post('/api/products').send(productPayload).expect(201);
    const createdProduct = prodRes.body;
    expect(createdProduct._id).toBeDefined();
    expect(Array.isArray(createdProduct.variants)).toBe(true);
    const variantMBlue = createdProduct.variants.find(
      (v: any) => v.color === 'blue' && v.size === 'M',
    );
    expect(variantMBlue).toBeDefined();
    const variantLRed = createdProduct.variants.find(
      (v: any) => v.color === 'red' && v.size === 'L',
    );
    expect(variantLRed).toBeDefined();

    // 5) GET products list (no filters) should include the product
    const listRes = await request(app).get('/api/products').expect(200);
    expect(listRes.body.data).toBeInstanceOf(Array);
    expect(listRes.body.data.some((p: any) => p._id === createdProduct._id)).toBe(true);

    // 6) GET filter by size & color (aggregation path)
    const filterRes = await request(app)
      .get('/api/products')
      .query({ size: 'M', color: 'blue', page: 1, limit: 10 })
      .expect(200);

    const filtered = filterRes.body.data;
    expect(filtered.length).toBeGreaterThanOrEqual(1);
    const filteredProduct = filtered.find((p: any) => p._id === createdProduct._id);
    expect(filteredProduct).toBeDefined();
    // variants in filteredProduct should be only matching variants (in-stock, color=blue,size=M)
    expect(filteredProduct.variants.every((v: any) => v.color === 'blue' && v.size === 'M')).toBe(
      true,
    );

    // 7) edit stock of the other variant (set stock to 2)
    await request(app)
      .patch(`/api/products/${createdProduct._id}/variant/${variantLRed._id}/stock`)
      .send({ newStock: 2 })
      .expect(200);

    // verify stock updated when fetching product by id
    const pById = await request(app).get(`/api/products/${createdProduct._id}`).expect(200);
    const updatedVariant = pById.body.variants.find(
      (v: any) => String(v._id) === String(variantLRed._id),
    );
    expect(updatedVariant.stock).toBe(2);

    // 8) Add to cart (uses auth shim that sets req.user)
    const addCartRes = await request(app)
      .post('/api/cart/add')
      .send({ productId: createdProduct._id, variantId: variantMBlue._id, quantity: 2 })
      .expect(200);

    const cart = addCartRes.body;
    expect(cart.items.length).toBe(1);
    expect(cart.items[0].quantity).toBe(2);

    // 9) update cart item quantity
    const updateRes = await request(app)
      .post('/api/cart/update')
      .send({ itemIdOrIndex: 0, quantity: 1 })
      .expect(200);
    expect(updateRes.body.items[0].quantity).toBe(1);

    // 10) Checkout: this should decrement variant stock (transactional)
    const purchaseRes = await request(app)
      .post('/api/cart/purchase')
      .send({ currency: 'usd' })
      .expect(200);

    expect(purchaseRes.body.order).toBeDefined();
    const order = purchaseRes.body.order;
    expect(order.items.length).toBeGreaterThan(0);
    // stripe clientSecret should be undefined when STRIPE_SECRET_KEY is not set
    expect(purchaseRes.body.clientSecret).toBeUndefined();

    // 11) confirm variant stock decremented: fetch product and assert variant stock decreased by 1 (we had quantity 1 at checkout)
    const afterCheckout = await request(app).get(`/api/products/${createdProduct._id}`).expect(200);
    const variantAfter = afterCheckout.body.variants.find(
      (v: any) => String(v._id) === String(variantMBlue._id),
    );
    expect(variantAfter.stock).toBe(3 - 1); // originally 3, we bought 1

    // 12) confirm cart cleared
    const cartDoc = await CartModel.findOne({ user: 'test-user-id' }).lean();
    expect(cartDoc).toBeDefined();
    expect(cartDoc!.items.length).toBe(0);

    // 13) confirm order persisted
    const foundOrder = await OrderModel.findById(order._id).lean();
    expect(foundOrder).toBeTruthy();
    expect(foundOrder!.items.length).toBeGreaterThan(0);
  });
});
