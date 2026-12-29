import { createClient } from "@/lib/supabase/server";
import { publicError } from "@/lib/public-error";
import { siteUrl } from "@/lib/site";
import App from "./marketplace";

export const metadata = siteUrl ? { alternates: { canonical: "/" } } : {};
export const dynamic = "force-dynamic";
async function readCatalog() {
  const sb = await createClient();
  const { data, error } = await sb.rpc("unloved_v2", { op: "read", data: {} });
  return { data, error, initialNow: Date.now() };
}
export default async function Page() {
  const { data, error, initialNow } = await readCatalog();
  return (
    <App
      initial={data}
      failure={error ? publicError(error) : undefined}
      initialNow={initialNow}
    />
  );
}
