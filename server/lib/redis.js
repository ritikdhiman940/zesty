/**
 * Optional Redis cache. If REDIS_URL is unset, all operations no-op.
 * Use for hot GET responses (restaurant list, single restaurant JSON).
 */
let client = null;
let connectPromise = null;

export async function getRedis() {
  if (!process.env.REDIS_URL) return null;
  if (client) return client;
  if (connectPromise) return connectPromise;
  connectPromise = (async () => {
    const { default: Redis } = await import('ioredis');
    const c = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 3, enableReadyCheck: true });
    try {
      await c.ping();
      console.log('🔴 Redis connected');
    } catch (e) {
      console.warn('⚠️  Redis unavailable — continuing without cache:', e.message);
      try { c.disconnect(); } catch { /* noop */ }
      return null;
    }
    client = c;
    return c;
  })();
  return connectPromise;
}

export async function cacheGet(key) {
  const r = await getRedis();
  if (!r) return null;
  try {
    const v = await r.get(key);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key, value, ttlSeconds = 60) {
  const r = await getRedis();
  if (!r) return;
  try {
    await r.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch { /* ignore */ }
}

export async function cacheDel(key) {
  const r = await getRedis();
  if (!r) return;
  try {
    await r.del(key);
  } catch { /* ignore */ }
}

export async function cacheDelPattern(pattern) {
  const r = await getRedis();
  if (!r) return;
  try {
    const keys = await r.keys(pattern);
    if (keys.length) await r.del(...keys);
  } catch { /* ignore */ }
}
