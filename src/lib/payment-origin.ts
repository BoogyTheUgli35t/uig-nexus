export function validateAppOrigin(origin: string) {
  const parsed = new URL(origin);
  const allowed = new Set(["https://nexus.unifiedinnovationsgroup.online", "https://uig-nexus-forge.lovable.app", "https://id-preview--e7f2d28c-3f58-49f2-8e1b-4904ccaa481a.lovable.app", "http://localhost:8080"]);
  if (!allowed.has(parsed.origin) || parsed.origin !== origin) throw new Error("Invalid checkout origin.");
  return parsed.origin;
}