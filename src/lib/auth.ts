import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

import { authorizeGoogleSignIn } from "@/features/auth/google-account";
import { prisma } from "@/lib/prisma";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET ? [Google] : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return false;
      return authorizeGoogleSignIn({
        subject: account.providerAccountId,
        email: profile?.email,
        emailVerified: profile?.email_verified,
        name: profile?.name,
      });
    },
    async jwt({ token, account }) {
      if (account?.provider === "google") {
        const local = await prisma.user.findUnique({ where: { googleSubject: account.providerAccountId } });
        if (!local) return null;
        token.userId = local.id;
        token.sessionVersion = local.sessionVersion;
        token.absoluteExpiresAt = Date.now() + SESSION_MAX_AGE * 1000;
        return token;
      }
      if (typeof token.userId !== "string" || typeof token.sessionVersion !== "number") {
        return null;
      }
      if (typeof token.absoluteExpiresAt !== "number" || !Number.isFinite(token.absoluteExpiresAt) || token.absoluteExpiresAt <= Date.now()) return null;
      const current = await prisma.user.findUnique({
        where: { id: token.userId },
        select: { sessionVersion: true },
      });
      if (!current || current.sessionVersion !== token.sessionVersion) {
        return null;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.userId === "string") {
        session.user.id = token.userId;
      }

      return session;
    },
  },
});
