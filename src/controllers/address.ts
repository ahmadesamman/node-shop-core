import { Request, Response } from 'express';
import { AddressService } from '../services/address';
import { catchAsync } from '../utils/catchAsync';
import { validateBody } from '../utils/validate';
import { createAddressSchema, updateAddressSchema } from '../schemas/address';
import AppError from '../utils/appError';

type RequestWithUser = Request & { user?: { id?: string } };

function getAuthenticatedUserId(req: RequestWithUser) {
  const id = req.user?.id;
  if (!id) throw new AppError('Authentication required', 401);
  return id;
}

export const listAddresses = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
  const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;

  if (Number.isNaN(page) || page < 1) throw new AppError('Invalid page query param', 400);
  if (Number.isNaN(limit) || limit < 1) throw new AppError('Invalid limit query param', 400);

  const addresses = await AddressService.getAddressesByUser(userId, { page, limit });
  res.json({ status: 'success', data: { addresses }, meta: { page, limit } });
});

export const getAddress = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const address = await AddressService.getAddressById(req.params.id, userId);
  if (!address) throw new AppError('Address not found.', 404);
  res.json({ status: 'success', data: { address } });
});

export const createAddress = [
  validateBody(createAddressSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const address = await AddressService.createAddress(userId, req.body);

    res
      .status(201)
      .location(`/addresses/${address._id}`)
      .json({ status: 'success', data: { address } });
  }),
];

export const updateAddress = [
  validateBody(updateAddressSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const updated = await AddressService.updateAddress(req.params.id, userId, req.body);
    res.json({ status: 'success', data: { address: updated } });
  }),
];

export const deleteAddress = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  await AddressService.deleteAddress(req.params.id, userId);
  res.status(204).send();
});
