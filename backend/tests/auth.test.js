import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { requireAuth, requireRole } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createAuthService } from "../src/services/authService.js";

const TEST_SECRET = "test-jwt-secret-must-be-at-least-16-chars";

function buildTestApp({ adminEmails = ["boss@example.com"], jwtTtl = "12h" } = {}) {
  const repos = createMemoryRepos();
  const app = createApp({
    repos,
    authConfig: {
      jwtSecret: TEST_SECRET,
      jwtTtl,
      adminEmails,
      bcryptRounds: 4,
    },
  });
  return { app, repos };
}

describe("Auth API contract", () => {
  it("POST /api/auth/signup creates a fan user, hashes password, and excludes credentials", async () => {
    const { app, repos } = buildTestApp();
    const res = await request(app).post("/api/auth/signup").send({
      name: "  Asha Rao ",
      email: "Asha@Example.com",
      password: "Password123!",
      role: "admin", // Must be ignored
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: "asha@example.com",
      name: "Asha Rao",
      role: "fan",
    });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();

    const stored = await repos.users.findByEmail("asha@example.com");
    expect(stored.passwordHash).not.toBe("Password123!");
    expect(stored.passwordHash.startsWith("$2")).toBe(true);
  });

  it("POST /api/auth/signup assigns admin only when email is in ADMIN_EMAILS", async () => {
    const { app } = buildTestApp({ adminEmails: ["boss@example.com"] });
    const res = await request(app).post("/api/auth/signup").send({
      name: "Boss",
      email: "BOSS@example.com",
      password: "StrongPassword1!",
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("admin");
  });

  it("POST /api/auth/signup returns 409 for case-insensitive duplicate email", async () => {
    const { app } = buildTestApp();
    await request(app).post("/api/auth/signup").send({
      name: "Fan One",
      email: "dup@example.com",
      password: "Password123!",
    });

    const dup = await request(app).post("/api/auth/signup").send({
      name: "Fan Two",
      email: "DUP@Example.com",
      password: "Password456!",
    });

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_EXISTS");
  });

  it("POST /api/auth/signup returns 400 naming invalid fields", async () => {
    const { app } = buildTestApp();

    const badEmail = await request(app).post("/api/auth/signup").send({
      name: "Fan",
      email: "not-an-email",
      password: "Password123!",
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.code).toBe("VALIDATION_ERROR");
    expect(badEmail.body.error.message).toContain("email");

    const shortPassword = await request(app).post("/api/auth/signup").send({
      name: "Fan",
      email: "fan@example.com",
      password: "short",
    });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.error.message).toContain("password");

    const missingName = await request(app).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "Password123!",
    });
    expect(missingName.status).toBe(400);
    expect(missingName.body.error.message).toContain("name");
  });

  it("POST /api/auth/login returns 200 with token/user and identical 401 message for bad credentials", async () => {
    const { app } = buildTestApp();
    await request(app).post("/api/auth/signup").send({
      name: "Rohit",
      email: "rohit@example.com",
      password: "Password123!",
    });

    const ok = await request(app).post("/api/auth/login").send({
      email: "ROHIT@example.com",
      password: "Password123!",
    });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe("string");
    expect(ok.body.user.email).toBe("rohit@example.com");
    expect(ok.body.user.passwordHash).toBeUndefined();

    const unknownEmail = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "Password123!",
    });
    const wrongPass = await request(app).post("/api/auth/login").send({
      email: "rohit@example.com",
      password: "WrongPassword!",
    });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.body.error.message).toBe(wrongPass.body.error.message);
  });

  it("GET /api/auth/me enforces Bearer authentication and returns current user", async () => {
    const { app } = buildTestApp();
    const signupRes = await request(app).post("/api/auth/signup").send({
      name: "Meera",
      email: "meera@example.com",
      password: "Password123!",
    });

    const noToken = await request(app).get("/api/auth/me");
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-real-token");
    expect(badToken.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: signupRes.body.user.id, role: "fan" },
      TEST_SECRET,
      { algorithm: "HS256", expiresIn: -10 }
    );
    const expired = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);

    const ok = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${signupRes.body.token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user).toEqual(signupRes.body.user);
  });

  it("requireRole enforces 403 for fan users and allows admin users", async () => {
    const repos = createMemoryRepos();
    const authService = createAuthService({
      userRepo: repos.users,
      jwtSecret: TEST_SECRET,
      adminEmails: ["admin@example.com"],
      bcryptRounds: 4,
    });

    const app = express();
    app.locals.repos = repos;
    app.locals.authService = authService;
    app.use(express.json());
    app.post("/api/auth/signup", async (req, res, next) => {
      try {
        res.status(201).json(await authService.signup(req.body));
      } catch (err) {
        next(err);
      }
    });
    app.get("/api/admin-only", requireAuth, requireRole("admin"), (req, res) => {
      res.status(200).json({ ok: true, user: req.user });
    });
    app.use(errorHandler);

    const fanRes = await request(app).post("/api/auth/signup").send({
      name: "Fan",
      email: "fan@example.com",
      password: "Password123!",
      role: "admin",
    });
    const adminRes = await request(app).post("/api/auth/signup").send({
      name: "Admin",
      email: "admin@example.com",
      password: "Password123!",
    });

    const unauth = await request(app).get("/api/admin-only");
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/admin-only")
      .set("Authorization", `Bearer ${fanRes.body.token}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    const allowed = await request(app)
      .get("/api/admin-only")
      .set("Authorization", `Bearer ${adminRes.body.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.user.role).toBe("admin");
  });
});
