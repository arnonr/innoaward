import { Elysia } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { prisma } from '../lib/prisma';
import type { Role } from '@prisma/client';

const rawJwtSecret = process.env.JWT_SECRET;
if (!rawJwtSecret || rawJwtSecret.length < 32) {
  throw new Error(
    'Startup Error: JWT_SECRET environment variable must be set and at least 32 characters long'
  );
}
const JWT_SECRET = rawJwtSecret;

export const JWT_ISSUER = 'kmutnb-innoaward';
export const JWT_AUDIENCE = 'kmutnb-innoaward-client';
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
export const SESSION_COOKIE_NAME = 'innoaward_session';

const DEFAULT_DEV_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://localhost:3001',
];

const MUTATING_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function getAllowedCorsOrigins(): string[] {
  const configured = process.env.CORS_ORIGINS;
  if (configured !== undefined && configured.trim() !== '') {
    return configured
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
  if (process.env.NODE_ENV === 'production') {
    return [];
  }
  return DEFAULT_DEV_CORS_ORIGINS;
}

const revokedTokens = new Map<string, number>();

function pruneExpiredRevocations(now = Date.now()): void {
  for (const [jti, expiresAt] of revokedTokens.entries()) {
    if (now >= expiresAt) {
      revokedTokens.delete(jti);
    }
  }
}

export function revokeToken(jti: string, exp?: number): void {
  if (!jti) return;
  const now = Date.now();
  pruneExpiredRevocations(now);

  const defaultTtlMs = 8 * 60 * 60 * 1000;
  const expiresAtMs =
    typeof exp === 'number' && Number.isFinite(exp)
      ? exp > 1e12
        ? exp
        : exp * 1000
      : now + defaultTtlMs;

  if (expiresAtMs > now) {
    revokedTokens.set(jti, expiresAtMs);
  }
}

export function isTokenRevoked(jti: string | undefined | null): boolean {
  if (!jti) return false;
  const expiresAtMs = revokedTokens.get(jti);
  if (expiresAtMs === undefined) return false;
  if (Date.now() >= expiresAtMs) {
    revokedTokens.delete(jti);
    return false;
  }
  return true;
}

function extractCookieToken(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === SESSION_COOKIE_NAME) {
      const rawValue = part.slice(eqIndex + 1).trim();
      if (!rawValue) return null;
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}

function getRequestOrigin(request: Request): string | null {
  try {
    const url = new URL(request.url);
    const forwardedHost = request.headers.get('x-forwarded-host')?.trim();
    const host = forwardedHost || request.headers.get('host')?.trim();
    const protoHeader = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const protocol = protoHeader || url.protocol.replace(/:$/, '');
    if (host) {
      return `${protocol}://${host}`;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export type AuthSource = 'bearer' | 'cookie' | null;

export interface AuthTokenMeta {
  jti: string;
  exp?: number;
}

export const authPlugin = new Elysia({ name: 'auth-plugin' })
  .use(
    jwt({
      name: 'jwt',
      secret: JWT_SECRET,
      alg: 'HS256',
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
      exp: JWT_EXPIRES_IN,
    })
  )
  .derive({ as: 'scoped' }, async ({ jwt, headers, request }) => {
    const authHeader = headers['authorization'] || headers['Authorization'];
    let token: string | null = null;
    let candidateSource: AuthSource = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
      candidateSource = 'bearer';
    } else {
      const cookieHeader =
        headers['cookie'] || headers['Cookie'] || request.headers.get('cookie');
      const cookieToken = extractCookieToken(cookieHeader);
      if (cookieToken) {
        token = cookieToken;
        candidateSource = 'cookie';
      }
    }

    if (!token || !candidateSource) {
      return {
        currentUser: null,
        authSource: null as AuthSource,
        authTokenPayload: null as AuthTokenMeta | null,
      };
    }

    const payload = await jwt.verify(token, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ['HS256'],
    });

    if (
      !payload ||
      !payload.sub ||
      typeof payload.jti !== 'string' ||
      !payload.jti ||
      isTokenRevoked(payload.jti)
    ) {
      return {
        currentUser: null,
        authSource: null as AuthSource,
        authTokenPayload: null as AuthTokenMeta | null,
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: String(payload.sub) },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        institution: true,
        educationLevelId: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        educationLevel: true,
      },
    });

    if (!user) {
      return {
        currentUser: null,
        authSource: null as AuthSource,
        authTokenPayload: null as AuthTokenMeta | null,
      };
    }

    return {
      currentUser: user,
      authSource: candidateSource,
      authTokenPayload: {
        jti: payload.jti,
        exp: typeof payload.exp === 'number' ? payload.exp : undefined,
      } as AuthTokenMeta,
    };
  })
  .onBeforeHandle({ as: 'scoped' }, ({ authSource, request, set }) => {
    if (authSource !== 'cookie') return;
    if (!MUTATING_HTTP_METHODS.has(request.method.toUpperCase())) return;

    const origin = request.headers.get('origin');
    const xRequestedWith = request.headers.get('x-requested-with');
    const requestOrigin = getRequestOrigin(request);
    const allowedOrigins = getAllowedCorsOrigins();

    const isSameOrigin = Boolean(origin && requestOrigin && origin === requestOrigin);
    const isAllowedOrigin = !origin || isSameOrigin || allowedOrigins.includes(origin);
    const hasCsrfProof = isSameOrigin || xRequestedWith === 'XMLHttpRequest';

    if (!isAllowedOrigin || !hasCsrfProof) {
      set.status = 403;
      return {
        success: false,
        message: 'คำขอไม่ผ่านการตรวจสอบความปลอดภัย CSRF (Forbidden)',
      };
    }
  });

export function requireAuth(roles?: Role[]) {
  return (app: Elysia) =>
    app.use(authPlugin).onBeforeHandle(({ currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return {
          success: false,
          message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)',
        };
      }

      if (roles && roles.length > 0 && !roles.includes(currentUser.role)) {
        set.status = 403;
        return {
          success: false,
          message: 'คุณไม่มีสิทธิ์เข้าถึงส่วนนี้ (Forbidden)',
        };
      }
    });
}
