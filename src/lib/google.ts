export async function googleEnabled(): Promise<boolean | null> {
  try {
    const response = await fetch(
      process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/settings",
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!response.ok) return null;
    const settings = await response.json();
    return typeof settings?.external?.google === "boolean"
      ? settings.external.google
      : null;
  } catch {
    return null;
  }
}
