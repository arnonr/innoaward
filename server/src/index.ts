import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { getAllowedCorsOrigins } from './middlewares/auth.middleware';
import { authController } from './modules/auth/auth.controller';
import { submissionsController } from './modules/submissions/submissions.controller';
import { winnersController } from './modules/winners/winners.controller';
import { announcementsController } from './modules/announcements/announcements.controller';
import { mastersController } from './modules/masters/masters.controller';
import { configController } from './modules/config/config.controller';
import { judgingController } from './modules/judging/judging.controller';
import { uploadsController } from './modules/uploads/uploads.controller';

const PORT = Number(process.env.PORT) || 3001;
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024; // 2 MiB default request limit
const MAX_UPLOAD_BODY_BYTES = 350 * 1024 * 1024; // 350 MB for 2-3 min video uploads (ArtifactUploadField chunks at 2 MiB; single-shot max is 300 MB)

function getSecurityHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (process.env.NODE_ENV === 'production') {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

function applySecurityHeaders(setHeaders: Record<string, string | number>, response?: unknown): void {
  const securityHeaders = getSecurityHeaders();
  for (const [key, value] of Object.entries(securityHeaders)) {
    setHeaders[key] = value;
  }
  if (response instanceof Response) {
    for (const [key, value] of Object.entries(securityHeaders)) {
      try {
        response.headers.set(key, value);
      } catch {
        // Ignore immutable response headers
      }
    }
  }
}

function payloadTooLargeResponse(): Response {
  return new Response(
    JSON.stringify({
      success: false,
      message: 'ขนาดข้อมูลคำขอเกินขีดจำกัดที่กำหนด (Payload Too Large)',
    }),
    {
      status: 413,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        ...getSecurityHeaders(),
      },
    }
  );
}

const allowedOriginSet = new Set(getAllowedCorsOrigins());

const baseApp = new Elysia().use(
  cors({
    origin: (request) => {
      const origin = request.headers.get('origin');
      if (!origin) return false;
      // Re-read dynamically in case CORS_ORIGINS changes in tests
      const dynamicAllowed = getAllowedCorsOrigins();
      return allowedOriginSet.has(origin) || dynamicAllowed.includes(origin);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

if (process.env.NODE_ENV !== 'production') {
  baseApp.use(
    swagger({
      path: '/swagger',
      documentation: {
        info: {
          title: 'KMUTNB Innovation Awards 2027 API',
          version: '2.0.0',
          description: 'Production Backend API Engine built with Bun, Elysia.js, Prisma ORM, and PostgreSQL 18',
        },
        tags: [
          { name: 'Authentication', description: 'User registration, login, and JWT session verification' },
          { name: 'Submissions', description: 'Contestant submissions, draft management, and tracking code status lookup' },
          { name: 'Winners', description: 'Hall of Fame awarded projects and historical records' },
          { name: 'Announcements', description: 'Official competition announcements and finalists rosters' },
          { name: 'Masters', description: 'Master catalog for competition years, innovation categories, and education levels' },
          { name: 'Config', description: 'Dynamic competition event settings and system health check' },
        ],
      },
    })
  );
}

export const app = baseApp
  // Enforce body size limit on non-upload routes and attach security headers
  .onRequest(async ({ request, set }) => {
    applySecurityHeaders(set.headers);

    const pathname = new URL(request.url).pathname;
    const isUploadRoute =
      pathname === '/api/uploads/artifact' || pathname === '/innoawards/api/uploads/artifact';

    if (!isUploadRoute && ['POST', 'PUT', 'PATCH'].includes(request.method.toUpperCase())) {
      const contentLengthRaw = request.headers.get('content-length');
      if (contentLengthRaw !== null) {
        const contentLength = Number(contentLengthRaw);
        if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
          return payloadTooLargeResponse();
        }
      } else if (request.body) {
        try {
          const reader = request.clone().body?.getReader();
          if (reader) {
            let totalBytes = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              totalBytes += value.byteLength;
              if (totalBytes > MAX_JSON_BODY_BYTES) {
                await reader.cancel();
                return payloadTooLargeResponse();
              }
            }
          }
        } catch {
          // Defer malformed body handling to Elysia
        }
      }
    }
  })
  .onAfterHandle(({ set, response }) => {
    applySecurityHeaders(set.headers, response);
  })
  // Global Error Handling
  .onError(({ code, error, set }) => {
    applySecurityHeaders(set.headers);
    console.error(`[API Error] [${code}]:`, error);

    if (code === 'VALIDATION') {
      set.status = 422;
      if (process.env.NODE_ENV === 'production') {
        return {
          success: false,
          message: 'ข้อมูลที่ส่งมาไม่ถูกต้องตามรูปแบบที่กำหนด (Validation Error)',
        };
      }
      return {
        success: false,
        message: 'ข้อมูลที่ส่งมาไม่ถูกต้องตามรูปแบบที่กำหนด (Validation Error)',
        errors: error.all,
      };
    }

    if (code === 'NOT_FOUND') {
      set.status = 404;
      return {
        success: false,
        message: 'ไม่พบเส้นทาง API ที่ร้องขอ (Not Found)',
      };
    }

    set.status = 500;
    return {
      success: false,
      message: 'เกิดข้อผิดพลาดภายในระบบเซิร์ฟเวอร์ (Internal Server Error)',
    };
  })
  // Mount Domain Modules
  .use(configController)
  .use(authController)
  .use(submissionsController)
  .use(winnersController)
  .use(announcementsController)
  .use(mastersController)
  .use(judgingController)
  .use(uploadsController)
  // Support subpath-prefixed reverse proxies (/innoawards/api/*)
  .group('/innoawards', (subpath) =>
    subpath
      .use(configController)
      .use(authController)
      .use(submissionsController)
      .use(winnersController)
      .use(announcementsController)
      .use(mastersController)
      .use(judgingController)
      .use(uploadsController)
  );

if (process.env.NODE_ENV !== 'test') {
  app.listen({
    port: PORT,
    maxRequestBodySize: MAX_UPLOAD_BODY_BYTES,
    idleTimeout: 255,
  });
  console.log(`🚀 KMUTNB Innovation Awards 2027 PostgreSQL Engine running at http://${app.server?.hostname}:${app.server?.port}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`📑 Interactive Swagger UI available at http://${app.server?.hostname}:${app.server?.port}/swagger`);
  }
}

export default app;
