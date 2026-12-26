import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jar = await cookies();
  const next = safeNext(
    jar.get("unloved-return")?.value ?? searchParams.get("next"),
  );
  jar.delete("unloved-return");
  const code = searchParams.get("code");
  let destination =
    searchParams.get("error") === "access_denied"
      ? "/?error=cancelled#login"
      : "/?error=link_invalid#login";
  if (code && !searchParams.has("error")) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.session) destination = next;
    } catch {
      destination = "/?error=google_unavailable#login";
    }
  }
  // Preserve the exact host that received the session cookies, including 127.0.0.1.
  return new Response(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}
