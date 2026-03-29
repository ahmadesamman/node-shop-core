import { Request, Response } from 'express';
import NodeCache from 'node-cache';
import { setTimeout as sleep } from 'timers/promises';

const cache = new NodeCache({ stdTTL: 600 });

export const cacheSet = async (req: Request, res: Response) => {
  const { key, value, ttl } = req.body;
  cache.set(key, value, ttl);
  res.json({ status: 'success', message: 'Cached' });
};

export const cacheGet = async (req: Request, res: Response) => {
  const { key } = req.query;
  const value = cache.get(key as string);
  res.json({ status: 'success', data: { value } });
};

export const startBackgroundJob = async (req: Request, res: Response) => {
  const { jobName, duration } = req.body;
  setImmediate(async () => {
    await sleep(duration || 1000);
  });
  res.json({ status: 'success', message: `Job ${jobName} started` });
};
