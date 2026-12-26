import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refresh cookies before the server-rendered catalogue reads the signed-in account.
export async function proxy(request: NextRequest) {
  const fresh: {
    name: string;
    value: string;
    options: import("@supabase/ssr").CookieOptions;
  }[] = [];
  const responseHeaders = new Headers();
  if (
    request.cookies
      .getAll()
      .some((c) => /^sb-.+-auth-token(?:\.\d+)?$/.test(c.name))
  ) {
    const client = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(entries, headers) {
            for (const c of entries) {
              request.cookies.set(c.name, c.value);
              fresh.push(c);
            }
            for (const [key, value] of Object.entries(headers))
              responseHeaders.set(key, value);
          },
        },
      },
    );
    await client.auth.getClaims();
  }
  const response = NextResponse.next({ request });
  for (const c of fresh) response.cookies.set(c.name, c.value, c.options);
  responseHeaders.forEach((value, key) => response.headers.set(key, value));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/"] };
