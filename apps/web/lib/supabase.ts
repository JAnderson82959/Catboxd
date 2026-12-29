import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { cookieOptions } from "./cookies";
import type { Database } from "./database.types";

export const settings = () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set.");
  return { url, key };
};

/** Acts as the person making this request, so the database's own rules apply. */
export const db = cache(async () => {
  const { url, key } = settings();
  const jar = await cookies();
  return createServerClient<Database>(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => {
        try {
          for (const { name, value, options } of all) jar.set(name, value, options);
        } catch {
          // Pages cannot set cookies. proxy.ts has already renewed the session.
        }
      },
    },
  });
});

/** The signed-in person's id, from a session whose signature has been checked. */
export const getUserId = cache(async (): Promise<string | null> => {
  const { data } = await (await db()).auth.getClaims();
  return data?.claims.sub ?? null;
});
