import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/db";

const isPostgres =
  process.env.DATABASE_URL?.startsWith("postgres://") ||
  process.env.DATABASE_URL?.startsWith("postgresql://");

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: isPostgres ? "postgresql" : "sqlite",
  }),
  trustedOrigins: ["https://*.vercel.app", "http://localhost:3000"],
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
  },
  session: {
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    cookiePrefix: "absensi",
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "EMPLOYEE",
        input: false,
      },
      status: {
        type: "string",
        required: true,
        defaultValue: "PENDING",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
      },
      position: {
        type: "string",
        required: false,
      },
      username: {
        type: "string",
        required: false,
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
