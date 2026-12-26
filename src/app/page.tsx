import { createClient } from "@/lib/supabase/server";
import { googleEnabled } from "@/lib/google";
import App from "./marketplace";
export const dynamic = "force-dynamic";
export default async function Page() {
  const sb = await createClient();
  const [{ data, error }, google] = await Promise.all([
    sb.rpc("unloved_v2", { op: "read", data: {} }),
    googleEnabled(),
  ]);
  return <App initial={data} failure={error?.message} google={google} />;
}
