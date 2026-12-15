import { Elysia } from 'elysia';
import { prisma } from '../../lib/prisma';
import { getDummyPasswordHash, hashPassword, verifyPassword } from '../../lib/auth-utils';
import { authLoginLimiter, authRegisterLimiter, buildIpEmailRateLimitKey } from '../../lib/rate-limit';
import {
  authPlugin,
  JWT_AUDIENCE,
  JWT_ISSUER,
  revokeToken,
  SESSION_COOKIE_NAME,
} from '../../middlewares/auth.middleware';
import { registerSchema, loginSchema } from './auth.schema';
import { Role } from '@prisma/client';

const SESSION_COOKIE_MAX_AGE_SECONDS = 28800; // 8 hours

function buildSessionCookie(token: string, maxAgeSeconds = SESSION_COOKIE_MAX_AGE_SECONDS): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export const authController = new Elysia({ prefix: '/api/auth' })
  .use(authPlugin)

  // Register New User
  .post(
    '/register',
    async ({ body, jwt, request, set }) => {
      const { email, password, fullName, phone, institution, educationLevel } = body;

      const normalizedEmail = email.toLowerCase().trim();
      const rateLimitKey = buildIpEmailRateLimitKey('register', request, normalizedEmail);
      const rateLimit = authRegisterLimiter.check(rateLimitKey);
      if (!rateLimit.allowed) {
        set.status = 429;
        set.headers['retry-after'] = String(rateLimit.retryAfterSeconds);
        return {
          success: false,
          message: 'มีการร้องขอมากเกินไป โปรดลองใหม่ในภายหลัง (Too Many Requests)',
        };
      }

      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (existing) {
        set.status = 400;
        return {
          success: false,
          message: 'อีเมลนี้มีอยู่ในระบบแล้ว โปรดเข้าสู่ระบบ',
        };
      }

      // Find education level (resolve by code or id; fallback to 'general_public', then first active)
      const requestedLevel = educationLevel?.trim();
      let level = requestedLevel
        ? await prisma.educationLevel.findFirst({
            where: {
              OR: [{ code: requestedLevel }, { id: requestedLevel }],
            },
          })
        : null;

      if (!level) {
        level = await prisma.educationLevel.findFirst({
          where: { code: 'general_public' },
        });
      }

      if (!level) {
        level = await prisma.educationLevel.findFirst({
          where: { isActive: true },
          orderBy: { orderIndex: 'asc' },
        });
      }

      if (!level) {
        set.status = 500;
        return {
          success: false,
          message: 'ไม่พบข้อมูลระดับผู้เข้าแข่งขันในระบบ',
        };
      }

      const passwordHash = await hashPassword(password);

      const newUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          fullName: fullName.trim(),
          phone: phone || '',
          institution: institution || 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
          educationLevelId: level!.id,
          role: Role.CONTESTANT,
        },
        include: {
          educationLevel: true,
        },
      });

      const token = await jwt.sign({
        sub: newUser.id,
        email: newUser.email,
        role: newUser.role,
        jti: crypto.randomUUID(),
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
      });

      set.headers['set-cookie'] = buildSessionCookie(token);

      return {
        success: true,
        message: 'ลงทะเบียนสำเร็จเข้าสู่ระบบเรียบร้อย',
        token,
        user: {
          id: newUser.id,
          email: newUser.email,
          fullName: newUser.fullName,
          phone: newUser.phone,
          institution: newUser.institution,
          role: newUser.role,
          educationLevel: {
            id: newUser.educationLevel.id,
            code: newUser.educationLevel.code,
            nameTh: newUser.educationLevel.nameTh,
            nameEn: newUser.educationLevel.nameEn,
          },
        },
      };
    },
    {
      body: registerSchema,
    }
  )

  // Login User
  .post(
    '/login',
    async ({ body, jwt, request, set }) => {
      const { email, password } = body;
      const normalizedEmail = email.toLowerCase().trim();

      const rateLimitKey = buildIpEmailRateLimitKey('login', request, normalizedEmail);
      const rateLimit = authLoginLimiter.check(rateLimitKey);
      if (!rateLimit.allowed) {
        set.status = 429;
        set.headers['retry-after'] = String(rateLimit.retryAfterSeconds);
        return {
          success: false,
          message: 'มีการร้องขอมากเกินไป โปรดลองใหม่ในภายหลัง (Too Many Requests)',
        };
      }

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: { educationLevel: true },
      });

      const dummyHash = await getDummyPasswordHash();
      const targetHash = user?.passwordHash || dummyHash;
      const isValid = await verifyPassword(password || 'invalid-password-sentinel', targetHash);

      if (!user || !password || !isValid) {
        set.status = 401;
        return {
          success: false,
          message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง โปรดลองใหม่อีกครั้ง',
        };
      }

      const token = await jwt.sign({
        sub: user.id,
        email: user.email,
        role: user.role,
        jti: crypto.randomUUID(),
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
      });

      set.headers['set-cookie'] = buildSessionCookie(token);

      return {
        success: true,
        message: 'เข้าสู่ระบบสำเร็จ',
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          institution: user.institution,
          role: user.role,
          educationLevel: {
            id: user.educationLevel.id,
            code: user.educationLevel.code,
            nameTh: user.educationLevel.nameTh,
            nameEn: user.educationLevel.nameEn,
          },
        },
      };
    },
    {
      body: loginSchema,
    }
  )

  // Logout User (revoke token jti & clear HttpOnly session cookie)
  .post('/logout', async ({ authTokenPayload, set }) => {
    if (authTokenPayload?.jti) {
      revokeToken(authTokenPayload.jti, authTokenPayload.exp);
    }

    set.headers['set-cookie'] = buildSessionCookie('', 0);

    return {
      success: true,
      message: 'ออกจากระบบเรียบร้อย',
    };
  })

  // Get Current Authenticated User Profile
  .get('/me', async ({ currentUser, set }) => {
    if (!currentUser) {
      set.status = 401;
      return {
        success: false,
        message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)',
      };
    }

    return {
      success: true,
      user: {
        id: currentUser.id,
        email: currentUser.email,
        fullName: currentUser.fullName,
        phone: currentUser.phone,
        institution: currentUser.institution,
        role: currentUser.role,
        educationLevel: currentUser.educationLevel,
      },
    };
  })

  // Non-erroring session probe for unauthenticated guests (avoids 401 console noise)
  .get('/session', async ({ currentUser }) => {
    if (!currentUser) {
      return {
        success: true,
        authenticated: false,
        user: null,
      };
    }

    return {
      success: true,
      authenticated: true,
      user: {
        id: currentUser.id,
        email: currentUser.email,
        fullName: currentUser.fullName,
        phone: currentUser.phone,
        institution: currentUser.institution,
        role: currentUser.role,
        educationLevel: currentUser.educationLevel,
      },
    };
  });
