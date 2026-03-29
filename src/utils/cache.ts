import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
export const redisClient = createClient({ url: redisUrl });

redisClient.on('error', (err) => {
  console.error('Redis error:', err);
});
redisClient.on('connect', () => {
  console.info('Redis client connecting...');
});
redisClient.on('ready', () => {
  console.info('Redis client ready.');
});
redisClient.on('end', () => {
  console.warn('Redis client connection closed.');
});

(async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
  } catch (err) {
    console.error('Redis connection error (ignored):', err);
  }
})();

async function ensureConnected(timeoutMs = 500): Promise<boolean> {
  if (redisClient.isOpen) return true;
  try {
    await Promise.race([
      redisClient.connect(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('redis connect timeout')), timeoutMs)),
    ]);
    return redisClient.isOpen;
  } catch (err: any) {
    console.warn(
      'Redis ensureConnected failed (will continue without cache):',
      err?.message ?? err,
    );
    return false;
  }
}

export async function cacheOrFetch<T = any>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl = 3600,
  options?: { force?: boolean },
): Promise<T> {
  const force = options?.force ?? false;

  const connected = await ensureConnected();
  if (!connected) {
    return fetchFn();
  }

  if (!force) {
    try {
      const cached = await redisClient.get(key);
      if (cached != null) {
        try {
          return JSON.parse(cached) as T;
        } catch (err) {
          console.warn('Redis JSON parse error (ignored):', err);
        }
      }
    } catch (err) {
      console.warn('Redis get error (ignored):', err);
    }
  }

  const data = await fetchFn();

  try {
    if (ttl === 0) {
      await redisClient.set(key, JSON.stringify(data));
    } else {
      await redisClient.set(key, JSON.stringify(data), { EX: ttl });
    }
  } catch (err) {
    console.warn('Redis set error (ignored):', err);
  }

  return data;
}

export async function invalidate(keyOrPattern: string) {
  const connected = await ensureConnected();
  if (!connected) {
    console.warn('Redis not available for invalidate; skipping.');
    return;
  }

  if (keyOrPattern.includes('*')) {
    const pattern = keyOrPattern;
    try {
      const batchSize = 100;
      const keysBuffer: string[] = [];

      for await (const rawKey of redisClient.scanIterator({ MATCH: pattern, COUNT: batchSize })) {
        const k = String(rawKey);
        keysBuffer.push(k);

        if (keysBuffer.length >= batchSize) {
          const batch = keysBuffer.splice(0, keysBuffer.length);
          await Promise.all(batch.map((kk) => redisClient.del(kk)));
        }
      }

      if (keysBuffer.length) {
        const remaining = keysBuffer.splice(0, keysBuffer.length);
        await Promise.all(remaining.map((kk) => redisClient.del(kk)));
      }
    } catch (err) {
      console.warn('Redis invalidate by pattern error (ignored):', err);
    }
    return;
  }

  try {
    await redisClient.del(keyOrPattern);
  } catch (err) {
    console.warn('Redis del error (ignored):', err);
  }
}

export async function invalidateNamespace(prefix: string) {
  const pattern = `${prefix}*`;
  await invalidate(pattern);
}

export function makeCacheKey(obj: Record<string, any>) {
  const entries = Object.entries(obj)
    .filter(
      ([_, v]) => v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === ''),
    )
    .map(([k, v]) => [k, v])
    .sort(([a], [b]) => a.localeCompare(b));
  return entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
}

export default {
  redisClient,
  cacheOrFetch,
  invalidate,
  invalidateNamespace,
  makeCacheKey,
};
