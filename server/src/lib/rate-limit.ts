export interface RateLimitConfig {
  windowMs: number;
  maxAttempts: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

const MAX_TRACKED_KEYS = 10_000;
const TEST_RELAXED_MULTIPLIER = 20;

export class SlidingWindowRateLimiter {
  private readonly defaultConfig: RateLimitConfig;
  private testOverride: RateLimitConfig | null = null;
  private readonly hits = new Map<string, number[]>();

  constructor(config: RateLimitConfig) {
    this.defaultConfig = config;
  }

  getActiveConfig(): RateLimitConfig {
    if (this.testOverride) {
      return this.testOverride;
    }
    if (process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_TEST_STRICT !== 'true') {
      return {
        windowMs: this.defaultConfig.windowMs,
        maxAttempts: this.defaultConfig.maxAttempts * TEST_RELAXED_MULTIPLIER,
      };
    }
    return this.defaultConfig;
  }

  setTestOverride(config: RateLimitConfig | null): void {
    this.testOverride = config;
  }

  reset(key?: string): void {
    if (key !== undefined) {
      this.hits.delete(key);
      return;
    }
    this.hits.clear();
  }

  private pruneStaleKeys(now: number, windowMs: number): void {
    if (this.hits.size <= MAX_TRACKED_KEYS) return;
    const cutoff = now - windowMs;
    for (const [k, timestamps] of this.hits.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.hits.delete(k);
      } else {
        this.hits.set(k, recent);
      }
    }
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const { windowMs, maxAttempts } = this.getActiveConfig();
    const cutoff = now - windowMs;
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= maxAttempts) {
      this.hits.set(key, recent);
      const oldestInWindow = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, oldestInWindow + windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        limit: maxAttempts,
      };
    }

    recent.push(now);
    this.hits.set(key, recent);
    this.pruneStaleKeys(now, windowMs);

    return {
      allowed: true,
      remaining: Math.max(0, maxAttempts - recent.length),
      retryAfterSeconds: 0,
      limit: maxAttempts,
    };
  }
}

export function extractClientIp(request: Request): string {
  const xRealIp = request.headers.get('x-real-ip')?.trim();
  if (xRealIp) return xRealIp;

  const xForwardedFor = request.headers.get('x-forwarded-for');
  if (xForwardedFor) {
    const first = xForwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }

  return 'local';
}

export function buildIpEmailRateLimitKey(scope: string, request: Request, email: string): string {
  const ip = extractClientIp(request);
  const normalizedEmail = email.toLowerCase().trim() || 'unknown';
  return `${scope}:${ip}:${normalizedEmail}`;
}

export const authLoginLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
});

export const authRegisterLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
});

export const authForgotPasswordLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
});
