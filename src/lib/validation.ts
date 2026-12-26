// Only internal hash routes are valid return targets in this app.
export function safeNext(s: string | null | undefined) {
  return s &&
    s.length <= 150 &&
    /^\/#[a-z0-9_-]+(?:\/[a-z0-9_-]+){0,2}$/i.test(s)
    ? s
    : "/";
}
