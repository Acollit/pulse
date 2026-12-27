import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { loginSchema } from "@/lib/validation";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Email и пароль",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Пароль", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        });
        if (!parsed.success) return null;

        try {
          const db = getDb();
          const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, parsed.data.email))
            .limit(1);
          if (!user) return null;
          const valid = await compare(parsed.data.password, user.passwordHash);
          if (!valid) return null;
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            isDemo: user.isDemo,
          };
        } catch (error) {
          console.error("Failed to authorize user", error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.isDemo = Boolean(user.isDemo);
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = typeof token.id === "string" ? token.id : "";
      session.user.isDemo = token.isDemo === true;
      return session;
    },
  },
});
