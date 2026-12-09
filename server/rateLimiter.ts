import type { NextFunction, Request, Response } from 'express';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * Simple in-memory fixed-window rate limiter per client IP + route group.
 * Keeps external API usage bounded without external Redis infrastructure.
 */
export function createRateLimiter(config: RateLimitConfig) {
  const buckets = new Map<string, BucketEntry>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || 'unknown';

    const key = `${config.keyPrefix}:${clientIp}`;
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + config.windowMs });
      res.setHeader('X-RateLimit-Limit', String(config.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, config.maxRequests - 1)));
      // Opportunistic pruning so map never grows unbounded
      if (buckets.size > 1000) {
        for (const [k, v] of buckets.entries()) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      return next();
    }

    if (existing.count >= config.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(config.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        error: `Too many requests right now. Please wait ${retryAfterSec}s and try again.`,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: retryAfterSec,
      });
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(config.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, config.maxRequests - existing.count)));
    return next();
  };
}

/**
 * Daily upstream API budget tracker to prevent accidental billing spikes
 * on Google Places, Google Routes, and Gemini endpoints.
 */
export class DailyBudgetGuard {
  private dayKey: string;
  private counts = new Map<string, number>();
  private readonly limits: Record<string, number>;

  constructor(limits: Record<string, number>) {
    this.limits = limits;
    this.dayKey = this.currentDayKey();
  }

  private currentDayKey(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private rolloverIfNeeded() {
    const today = this.currentDayKey();
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.counts.clear();
    }
  }

  public canConsume(service: string, cost = 1): boolean {
    this.rolloverIfNeeded();
    const limit = this.limits[service];
    if (typeof limit !== 'number' || limit <= 0) return true;
    const used = this.counts.get(service) ?? 0;
    return used + cost <= limit;
  }

  public consume(service: string, cost = 1): { allowed: boolean; used: number; limit: number } {
    this.rolloverIfNeeded();
    const limit = this.limits[service] ?? Number.MAX_SAFE_INTEGER;
    const used = this.counts.get(service) ?? 0;
    if (used + cost > limit) {
      return { allowed: false, used, limit };
    }
    const next = used + cost;
    this.counts.set(service, next);
    return { allowed: true, used: next, limit };
  }

  public getSnapshot(): Record<string, { used: number; limit: number }> {
    this.rolloverIfNeeded();
    const out: Record<string, { used: number; limit: number }> = {};
    for (const [service, limit] of Object.entries(this.limits)) {
      out[service] = { used: this.counts.get(service) ?? 0, limit };
    }
    return out;
  }
}

interface CacheRecord<T> {
  value: T;
  expiresAt: number;
}

/**
 * Short-lived in-memory TTL cache for deduplicating identical API calls.
 * Respects Google Maps Platform ToS by keeping Place attributes ephemeral in RAM
 * (never persisting Google Place names/addresses/hours/coordinates to Firestore).
 */
export class TtlCache<T> {
  private store = new Map<string, CacheRecord<T>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.maxEntries = maxEntries;
  }

  public get(key: string): T | null {
    const rec = this.store.get(key);
    if (!rec) return null;
    if (Date.now() >= rec.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return rec.value;
  }

  public set(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  public clear(): void {
    this.store.clear();
  }
}
