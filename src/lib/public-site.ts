export const SITE = "https://www.felipe.solutions";
export function protect(response: Response, url: URL) {
  const headers = new Headers(response.headers);
  const privatePage = /^\/(manager-felipe|obrigado)(\/|$)/i.test(url.pathname);
  if (privatePage || url.hostname !== new URL(SITE).hostname)
    headers.set("X-Robots-Tag", "noindex, nofollow");
  if (privatePage) headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (url.hostname.endsWith("felipe.solutions")) {
    headers.set("X-Frame-Options", "DENY");
    headers.set(
      "Content-Security-Policy",
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
    );
  }
  headers.set(
    "Content-Security-Policy-Report-Only",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co; img-src 'self' data: blob: https://*.supabase.co; frame-src https://challenges.cloudflare.com",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
