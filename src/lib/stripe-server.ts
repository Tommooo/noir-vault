import Stripe from "stripe";
import { CANONICAL_SITE_URL, siteUrl } from "@/lib/site";

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function checkoutOrigin(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("host")?.split(",")[0]?.trim();
  const host = forwardedHost || hostHeader || url.host;
  const protoHeader = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  let proto = protoHeader || url.protocol.replace(":", "") || "https";

  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (originUrl.protocol === "http:" || originUrl.protocol === "https:") {
        if (!host || originUrl.host === host) return originUrl.origin;
      }
    } catch {
      /* ignore malformed Origin */
    }
  }

  if (!host || (LOCAL_HOST.test(host) && (process.env.RENDER || process.env.NODE_ENV === "production"))) {
    return (process.env.RENDER_EXTERNAL_URL?.trim() || CANONICAL_SITE_URL || siteUrl()).replace(/\/$/, "");
  }

  if ((process.env.RENDER || process.env.NODE_ENV === "production") && proto === "http" && !LOCAL_HOST.test(host)) {
    proto = "https";
  }

  return `${proto}://${host}`;
}

let cached: { key: string; client: Stripe } | null = null;

export function stripeClient(key: string) {
  if (cached?.key === key) return cached.client;
  const client = new Stripe(key, {
    apiVersion: "2025-09-30.clover" as Stripe.LatestApiVersion,
    timeout: 12_000,
    maxNetworkRetries: 2,
    httpClient: Stripe.createFetchHttpClient(),
  });
  cached = { key, client };
  return client;
}

export function stripeErrorDiagnostics(error: unknown) {
  const record = error && typeof error === "object" ? (error as Record<string, unknown>) : null;
  const rawMessage =
    error instanceof Error ? error.message : typeof record?.message === "string" ? record.message : "unknown";
  return {
    type: typeof record?.type === "string" ? record.type : undefined,
    code: typeof record?.code === "string" ? record.code : undefined,
    statusCode: typeof record?.statusCode === "number" ? record.statusCode : undefined,
    requestId: typeof record?.requestId === "string" ? record.requestId : undefined,
    message: rawMessage.replace(/\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]+/g, "[redacted]"),
  };
}
