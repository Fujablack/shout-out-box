import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const KEY = "shout:current";
export const SECONDS = 20;
export const COOLDOWN = 30; // seconds between wins for one IP address

// Memory is only safe on your own computer. Vercel runs many separate
// instances, so there it must use Redis.
function memory() {
  if (process.env.VERCEL) throw new Error("Redis is not connected");
  const shout = globalThis.__shout;
  return shout && shout.expiresAt > Date.now() ? shout : null;
}

export async function getShout() {
  return redis ? await redis.get(KEY) : memory();
}

// Returns true only for the first post that arrives while the mic is free.
export async function claimMic(shout) {
  if (redis) {
    // NX = only set if empty, EX = delete after 20 seconds. Atomic.
    return (await redis.set(KEY, shout, { nx: true, ex: SECONDS })) === "OK";
  }
  if (memory()) return false;
  globalThis.__shout = shout;
  return true;
}

// Milliseconds before this IP address may shout again (0 = now).
export async function getCooldown(ip) {
  if (redis) return Math.max(0, await redis.pttl(`shout:cooldown:${ip}`));
  return Math.max(0, (globalThis.__cooldowns?.get(ip) || 0) - Date.now());
}

export async function startCooldown(ip) {
  if (redis) {
    await redis.set(`shout:cooldown:${ip}`, 1, { ex: COOLDOWN });
    return;
  }
  globalThis.__cooldowns ??= new Map();
  globalThis.__cooldowns.set(ip, Date.now() + COOLDOWN * 1000);
}
