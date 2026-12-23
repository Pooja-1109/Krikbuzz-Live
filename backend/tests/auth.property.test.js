import * as fc from "fast-check";
import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { requireAuth } from "../src/middleware/auth.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createAuthService } from "../src/services/authService.js";

const TEST_SECRET = "property-test-secret-key-123456";

function runRequireAuth(token, authService, repos) {
  return new Promise((resolve) => {
    const req = {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      app: { locals: { authService, repos } },
    };
    requireAuth(req, {}, (err) => {
      resolve(err ? { ok: false, statusCode: err.statusCode } : { ok: true, user: req.user });
    });
  });
}

// Feature: krikbuzz-live, Property 8: User responses never expose credentials
describe("Property 8: User responses never expose credentials", () => {
  it("always returns only { id, email, name, role } and ignores client-supplied role", async () => {
    const nameArb = fc
      .string({ minLength: 1, maxLength: 40 })
      .filter((s) => s.trim().length > 0);
    const localPartArb = fc
      .stringMatching(/^[a-z0-9]{1,12}$/);
    const domainArb = fc
      .stringMatching(/^[a-z]{2,8}$/);
    const passwordArb = fc.string({ minLength: 8, maxLength: 24 });
    const roleArb = fc.constantFrom("admin", "superadmin", "fan", undefined);

    await fc.assert(
      fc.asyncProperty(
        nameArb,
        localPartArb,
        domainArb,
        passwordArb,
        roleArb,
        async (name, localPart, domain, password, suppliedRole) => {
          const repos = createMemoryRepos();
          const authService = createAuthService({
            userRepo: repos.users,
            jwtSecret: TEST_SECRET,
            adminEmails: [],
            bcryptRounds: 4,
          });
          const email = `${localPart}@${domain}.com`;

          const signupRes = await authService.signup({
            name,
            email,
            password,
            ...(suppliedRole ? { role: suppliedRole } : {}),
          });
          const loginRes = await authService.login({ email, password });
          const meRes = authService.getMe(await repos.users.findById(signupRes.user.id));

          for (const userObj of [signupRes.user, loginRes.user, meRes]) {
            expect(Object.keys(userObj).sort()).toEqual(["email", "id", "name", "role"]);
            expect(userObj.role).toBe("fan");
            expect(userObj.password).toBeUndefined();
            expect(userObj.passwordHash).toBeUndefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: krikbuzz-live, Property 9: Tampered or expired tokens are rejected
describe("Property 9: Tampered or expired tokens are rejected", () => {
  it("accepts valid issued tokens and rejects tampered, wrong-secret, or expired tokens", async () => {
    const repos = createMemoryRepos();
    const authService = createAuthService({
      userRepo: repos.users,
      jwtSecret: TEST_SECRET,
      adminEmails: [],
      bcryptRounds: 4,
    });

    const user = await repos.users.create({
      email: "verify@example.com",
      name: "Verifier",
      passwordHash: "hashed",
      role: "fan",
    });

    const validToken = jwt.sign({ sub: user.id, role: user.role }, TEST_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });

    const validResult = await runRequireAuth(validToken, authService, repos);
    expect(validResult.ok).toBe(true);
    expect(validResult.user.id).toBe(user.id);

    // Tamper any single character inside the signature segment
    const parts = validToken.split(".");
    const sigPrefix = `${parts[0]}.${parts[1]}.`;
    const sig = parts[2];

    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: sig.length - 1 }),
        fc.constantFrom("A", "B", "x", "9", "_", "-"),
        async (index, replacement) => {
          fc.pre(sig[index] !== replacement);
          const mutatedSig = sig.slice(0, index) + replacement + sig.slice(index + 1);
          const tampered = sigPrefix + mutatedSig;
          const res = await runRequireAuth(tampered, authService, repos);
          expect(res.ok).toBe(false);
          expect(res.statusCode).toBe(401);
        }
      ),
      { numRuns: 100 }
    );

    const wrongSecretToken = jwt.sign({ sub: user.id, role: "fan" }, "other-secret-key-9999", {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    const wrongSecretRes = await runRequireAuth(wrongSecretToken, authService, repos);
    expect(wrongSecretRes.ok).toBe(false);
    expect(wrongSecretRes.statusCode).toBe(401);

    const expiredToken = jwt.sign({ sub: user.id, role: "fan" }, TEST_SECRET, {
      algorithm: "HS256",
      expiresIn: -60,
    });
    const expiredRes = await runRequireAuth(expiredToken, authService, repos);
    expect(expiredRes.ok).toBe(false);
    expect(expiredRes.statusCode).toBe(401);
  });
});
