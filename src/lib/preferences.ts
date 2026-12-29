type Drafts = Record<string, Record<string, string>>;
function readLocal(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function readDrafts(): Drafts {
  const drafts = readLocal("ul-drafts-v2");
  if (!record(drafts)) return {};
  return Object.fromEntries(
    Object.entries(drafts).filter(
      (pair): pair is [string, Record<string, string>] =>
        record(pair[1]) &&
        Object.values(pair[1]).every((v) => typeof v === "string"),
    ),
  );
}
export function readFavorites(key: string): string[] {
  const saved = readLocal(key);
  return Array.isArray(saved)
    ? [
        ...new Set(
          saved.filter(
            (v): v is string =>
              typeof v === "string" && /^[a-f0-9-]{36}$/i.test(v),
          ),
        ),
      ]
    : [];
}
