import { AppError } from "../../utils/appError.js";

function mapUniqueError(err, message) {
  if (err?.code === "P2002") {
    return new AppError(409, "UNIQUE_VIOLATION", message);
  }
  return err;
}

export function createPrismaUserRepo(prisma) {
  return {
    async create({ email, name, passwordHash, role = "fan" }) {
      try {
        return await prisma.user.create({
          data: {
            email: email.trim().toLowerCase(),
            name: name.trim(),
            passwordHash,
            role,
          },
        });
      } catch (err) {
        throw mapUniqueError(err, "Email is already registered");
      }
    },

    findByEmail(email) {
      return prisma.user.findUnique({
        where: { email: email.trim().toLowerCase() },
      });
    },

    findById(id) {
      return prisma.user.findUnique({ where: { id } });
    },

    findByIds(ids = []) {
      if (!ids.length) return Promise.resolve([]);
      return prisma.user.findMany({ where: { id: { in: ids } } });
    },
  };
}
