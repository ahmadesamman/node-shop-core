import { Request, Response } from 'express';
import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const allowedLevels = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;
type LogLevel = typeof allowedLevels[number];

export const logEvent = (req: Request, res: Response) => {
  let { level, message, meta } = req.body;
  if (!allowedLevels.includes(level)) level = 'info';
  (logger as any)[level](meta || {}, message);
  res.json({ status: 'success', message: 'Logged' });
};

export const getHealth = (req: Request, res: Response) => {
  res.json({ status: 'ok', uptime: process.uptime(), memory: process.memoryUsage() });
};
