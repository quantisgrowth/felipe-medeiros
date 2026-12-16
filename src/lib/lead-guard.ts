// Per-instance backstop. Distributed limits must also be enforced by the provider.
const attempts = new Map<string, { until: number; count: number }>();
export function takeSlot(key: string, now = Date.now()) {
  const entry = attempts.get(key);
  if (entry && entry.until > now) return ++entry.count <= 5;
  if (attempts.size >= 5000) {
    for (const [id, item] of attempts) if (item.until <= now) attempts.delete(id);
    if (attempts.size >= 5000) return false;
  }
  attempts.set(key, { until: now + 60000, count: 1 });
  return true;
}
export async function checkTurnstile(token: string, secret: string, hostname: string) {
  if (!secret || !token || token.length > 2048) throw Error("Verificação indisponível.");
  const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(6000),
  });
  if (!result.ok) throw Error("Verificação indisponível.");
  const data = (await result.json()) as { success: boolean; hostname: string; action: string };
  if (!data.success || data.hostname !== hostname || data.action !== "diagnostico")
    throw Error("Refaça a verificação.");
}
