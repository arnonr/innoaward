import { test, expect, describe, afterAll } from "bun:test";
import { Elysia } from "elysia";
import { authController } from "../src/modules/auth/auth.controller";
import { app as fullApp } from "../src/index";
import { authLoginLimiter, authRegisterLimiter } from "../src/lib/rate-limit";
import { prisma } from "../src/lib/prisma";

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader.split(";")[0]?.trim() || "";
}

describe("Authentication Module (/api/auth)", () => {
  const app = new Elysia().use(authController);

  const testEmail = `test-user-${Date.now()}@kmutnb.ac.th`;
  const defaultLevelEmail = `test-default-level-${Date.now()}@kmutnb.ac.th`;
  const cookieTestEmail = `test-cookie-${Date.now()}@kmutnb.ac.th`;
  const testPassword = "PasswordTest2026!";
  let jwtToken = "";

  afterAll(async () => {
    authLoginLimiter.setTestOverride(null);
    authLoginLimiter.reset();
    authRegisterLimiter.setTestOverride(null);
    authRegisterLimiter.reset();
    await prisma.user.deleteMany({
      where: { email: { in: [testEmail, defaultLevelEmail, cookieTestEmail] } },
    });
  });

  test("POST /api/auth/register rejects missing or short (< 8 chars) password", async () => {
    const missingRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `no-pass-${Date.now()}@kmutnb.ac.th`,
          fullName: "ไม่มีรหัสผ่าน",
        }),
      })
    );
    expect(missingRes.status).toBe(422);

    const shortRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `short-pass-${Date.now()}@kmutnb.ac.th`,
          password: "short12",
          fullName: "รหัสสั้นเกินไป",
        }),
      })
    );
    expect(shortRes.status).toBe(422);
  });

  test("POST /api/auth/register creates a new contestant with educationLevel=general_public, sets HttpOnly cookie, and returns JWT token", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
          fullName: "ทดสอบ ผู้เข้าแข่งขัน",
          phone: "089-999-8888",
          institution: "คณะวิศวกรรมศาสตร์ มจพ.",
          educationLevel: "general_public",
        }),
      })
    );

    expect(response.status).toBe(200);
    const setCookie = response.headers.get("set-cookie") || "";
    expect(setCookie).toContain("innoaward_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.token).toBeDefined();
    expect(json.user.email).toBe(testEmail);
    expect(json.user.role).toBe("CONTESTANT");
    expect(json.user.passwordHash).toBeUndefined();
    expect(json.user.educationLevel).toBeDefined();
    expect(json.user.educationLevel.code).toBe("general_public");

    jwtToken = json.token;
  });

  test("POST /api/auth/register defaults educationLevel to general_public when omitted", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: defaultLevelEmail,
          password: testPassword,
          fullName: "สมชาย ไม่ระบุระดับ",
        }),
      })
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.user.educationLevel).toBeDefined();
    expect(json.user.educationLevel.code).toBe("general_public");
  });

  test("POST /api/auth/register rejects duplicate email", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
          fullName: "สมหญิง นวัตกรรม",
        }),
      })
    );

    expect(response.status).toBe(400);
    const json: any = await response.json();
    expect(json.success).toBe(false);
    expect(json.message).toContain("มีอยู่ในระบบแล้ว");
  });

  test("POST /api/auth/login succeeds with valid credentials and sets HttpOnly cookie", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
        }),
      })
    );

    expect(response.status).toBe(200);
    const setCookie = response.headers.get("set-cookie") || "";
    expect(setCookie).toContain("innoaward_session=");
    expect(setCookie).toContain("HttpOnly");

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.token).toBeDefined();
    expect(json.user.email).toBe(testEmail);
    expect(json.user.passwordHash).toBeUndefined();
  });

  test("POST /api/auth/login returns identical generic 401 message for wrong password and unregistered email", async () => {
    const wrongPassRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          password: "WrongPassword!",
        }),
      })
    );
    expect(wrongPassRes.status).toBe(401);
    const wrongPassJson: any = await wrongPassRes.json();
    expect(wrongPassJson.success).toBe(false);

    const missingUserRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `nonexistent-${Date.now()}@kmutnb.ac.th`,
          password: "AnyPassword123!",
        }),
      })
    );
    expect(missingUserRes.status).toBe(401);
    const missingUserJson: any = await missingUserRes.json();
    expect(missingUserJson.success).toBe(false);

    expect(wrongPassJson.message).toBe(missingUserJson.message);
  });

  test("GET /api/auth/me returns current user profile without passwordHash when valid token provided", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/auth/me", {
        headers: {
          Authorization: `Bearer ${jwtToken}`,
        },
      })
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.user.email).toBe(testEmail);
    expect(json.user.fullName).toBe("ทดสอบ ผู้เข้าแข่งขัน");
    expect(json.user.passwordHash).toBeUndefined();
  });

  test("GET /api/auth/me returns 401 Unauthorized without token", async () => {
    const response = await app.handle(new Request("http://localhost/api/auth/me"));
    expect(response.status).toBe(401);
    const json: any = await response.json();
    expect(json.success).toBe(false);
  });

  test("HttpOnly cookie auth, CSRF protection on cross-origin cookie mutation, and logout jti revocation", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cookieTestEmail,
          password: testPassword,
          fullName: "Cookie Session Tester",
        }),
      })
    );
    expect(regRes.status).toBe(200);
    const cookiePair = extractCookiePair(regRes.headers.get("set-cookie"));
    expect(cookiePair).toStartWith("innoaward_session=");
    const regJson: any = await regRes.json();

    // Cookie works for GET /api/auth/me
    const meWithCookie = await app.handle(
      new Request("http://localhost/api/auth/me", {
        headers: { Cookie: cookiePair },
      })
    );
    expect(meWithCookie.status).toBe(200);
    const meJson: any = await meWithCookie.json();
    expect(meJson.user.email).toBe(cookieTestEmail);
    expect(meJson.user.passwordHash).toBeUndefined();

    // Cross-origin cookie mutation is blocked with 403 CSRF error
    const csrfBlockedRes = await app.handle(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: {
          Cookie: cookiePair,
          Origin: "https://evil.example.com",
          "X-Requested-With": "XMLHttpRequest",
        },
      })
    );
    expect(csrfBlockedRes.status).toBe(403);

    // Cookie mutation without same-origin Origin or X-Requested-With is also blocked with 403
    const missingProofRes = await app.handle(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: {
          Cookie: cookiePair,
        },
      })
    );
    expect(missingProofRes.status).toBe(403);

    // Allowed origin + X-Requested-With succeeds, revokes jti, and clears cookie
    const logoutRes = await app.handle(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: {
          Cookie: cookiePair,
          Origin: "http://localhost:5173",
          "X-Requested-With": "XMLHttpRequest",
        },
      })
    );
    expect(logoutRes.status).toBe(200);
    const clearedCookie = logoutRes.headers.get("set-cookie") || "";
    expect(clearedCookie).toContain("innoaward_session=");
    expect(clearedCookie).toContain("Max-Age=0");

    // Revoked token (via cookie or bearer) is rejected with 401
    const meAfterLogoutCookie = await app.handle(
      new Request("http://localhost/api/auth/me", {
        headers: { Cookie: cookiePair },
      })
    );
    expect(meAfterLogoutCookie.status).toBe(401);

    const meAfterLogoutBearer = await app.handle(
      new Request("http://localhost/api/auth/me", {
        headers: { Authorization: `Bearer ${regJson.token}` },
      })
    );
    expect(meAfterLogoutBearer.status).toBe(401);
  });

  test("POST /api/auth/login enforces 429 rate limiting keyed by IP + email", async () => {
    const rateEmail = `ratelimit-${Date.now()}@kmutnb.ac.th`;
    authLoginLimiter.reset();
    authLoginLimiter.setTestOverride({ windowMs: 60_000, maxAttempts: 3 });

    try {
      for (let i = 0; i < 3; i++) {
        const res = await app.handle(
          new Request("http://localhost/api/auth/login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Forwarded-For": "203.0.113.10",
            },
            body: JSON.stringify({
              email: rateEmail,
              password: "WrongPassword123!",
            }),
          })
        );
        expect(res.status).toBe(401);
      }

      const blockedRes = await app.handle(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": "203.0.113.10",
          },
          body: JSON.stringify({
            email: rateEmail,
            password: "WrongPassword123!",
          }),
        })
      );
      expect(blockedRes.status).toBe(429);
      expect(Number(blockedRes.headers.get("retry-after"))).toBeGreaterThan(0);

      // Different IP is not blocked for the same email
      const otherIpRes = await app.handle(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": "203.0.113.99",
          },
          body: JSON.stringify({
            email: rateEmail,
            password: "WrongPassword123!",
          }),
        })
      );
      expect(otherIpRes.status).toBe(401);
    } finally {
      authLoginLimiter.setTestOverride(null);
      authLoginLimiter.reset();
    }
  });
});

describe("Global Security Headers, CORS & Body Limits", () => {
  test("Responses include security headers and reject untrusted CORS origins", async () => {
    const untrustedRes = await fullApp.handle(
      new Request("http://localhost/api/announcements", {
        headers: { Origin: "https://untrusted-attacker.example" },
      })
    );
    expect(untrustedRes.status).toBe(200);
    expect(untrustedRes.headers.get("access-control-allow-origin")).toBeNull();
    expect(untrustedRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(untrustedRes.headers.get("x-frame-options")).toBe("DENY");
    expect(untrustedRes.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(untrustedRes.headers.get("permissions-policy")).toBe(
      "camera=(), microphone=(), geolocation=()"
    );

    const trustedRes = await fullApp.handle(
      new Request("http://localhost/api/announcements", {
        headers: { Origin: "http://localhost:5173" },
      })
    );
    expect(trustedRes.status).toBe(200);
    expect(trustedRes.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(trustedRes.headers.get("access-control-allow-credentials")).toBe("true");
  });

  test("Non-upload routes reject payloads > 2 MiB with 413 Payload Too Large", async () => {
    const oversizedBody = "a".repeat(2 * 1024 * 1024 + 100);
    const res = await fullApp.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(oversizedBody.length),
        },
        body: oversizedBody,
      })
    );
    expect(res.status).toBe(413);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
