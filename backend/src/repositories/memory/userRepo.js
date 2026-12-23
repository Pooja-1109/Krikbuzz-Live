import crypto from "node:crypto";
import { AppError } from "../../utils/appError.js";

export function createMemoryUserRepo() {
  const byId = new Map();
  const idByEmail = new Map();

  return {
    async create({ email, name, passwordHash, role = "fan" }) {
      const normalizedEmail = email.trim().toLowerCase();
      if (idByEmail.has(normalizedEmail)) {
        throw new AppError(409, "UNIQUE_VIOLATION", "Email is already registered");
      }

      const user = {
        id: crypto.randomUUID(),
        email: normalizedEmail,
        name: name.trim(),
        passwordHash,
        role,
        createdAt: new Date(),
      };

      byId.set(user.id, user);
      idByEmail.set(normalizedEmail, user.id);
      return { ...user };
    },

    async findByEmail(email) {
      const id = idByEmail.get(email.trim().toLowerCase());
      if (!id) return null;
      return { ...byId.get(id) };
    },

    async findById(id) {
      const user = byId.get(id);
      return user ? { ...user } : null;
    },

    async findByIds(ids = []) {
      const results = [];
      for (const id of ids) {
        const user = byId.get(id);
        if (user) results.push({ ...user });
      }
      return results;
    },
  };
}
