/**
 * worker/src/routes/webhooks.ts
 *
 * POST /api/webhooks/clerk
 *
 * Handles Clerk billing webhooks (Svix-signed).
 * Currently handles:
 *   - user.created → initialize free credits
 *   - billing.subscription.created / updated → upgrade to pro credits
 */

import { Hono } from "hono";
import type { Env } from "../types";

const webhookRoutes = new Hono<{ Bindings: Env }>();

webhookRoutes.post("/clerk", async (c) => {
  const secret = c.env.CLERK_WEBHOOK_SECRET;

  if (!secret) {
    return c.json({ error: "Webhook secret not configured" }, 500);
  }

  // Verify Svix signature
  const svixId = c.req.header("svix-id");
  const svixTimestamp = c.req.header("svix-timestamp");
  const svixSignature = c.req.header("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return c.json({ error: "Missing Svix headers" }, 400);
  }

  const rawBody = await c.req.text();

  const isValid = await verifySvixSignature(
    secret,
    svixId,
    svixTimestamp,
    rawBody,
    svixSignature,
  );

  if (!isValid) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  const payload = JSON.parse(rawBody) as {
    type: string;
    data: Record<string, unknown>;
  };

  try {
    switch (payload.type) {
      case "user.created": {
        const userId = payload.data.id as string;
        if (userId) {
          const now = new Date();
          const periodEnd = new Date(now);
          periodEnd.setMonth(periodEnd.getMonth() + 1);
          periodEnd.setDate(1);
          periodEnd.setHours(0, 0, 0, 0);

          await c.env.METADATA.put(
            `credits:${userId}`,
            JSON.stringify({
              used: 0,
              total: 50,
              plan: "free",
              periodEnd: periodEnd.toISOString(),
            }),
          );
        }
        break;
      }

      case "billing.subscription.created":
      case "billing.subscription.updated": {
        const userId = payload.data.user_id as string;
        const status = payload.data.status as string;
        const planSlug = (payload.data.plan as { slug?: string })?.slug ?? "";

        if (userId && status === "active") {
          const isPro =
            planSlug.toLowerCase().includes("pro") ||
            planSlug.toLowerCase().includes("premium");

          const existing = await c.env.METADATA.get<{
            used: number;
            total: number;
            plan: string;
            periodEnd: string;
          }>(`credits:${userId}`, "json");

          const now = new Date();
          const periodEnd = new Date(now);
          periodEnd.setMonth(periodEnd.getMonth() + 1);
          periodEnd.setDate(1);

          await c.env.METADATA.put(
            `credits:${userId}`,
            JSON.stringify({
              used: existing?.used ?? 0,
              total: isPro ? 999999 : 50,
              plan: isPro ? "pro" : "free",
              periodEnd: periodEnd.toISOString(),
            }),
          );
        }
        break;
      }

      default:
        // Ignore other events
        break;
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
    return c.json({ error: "Handler failed" }, 500);
  }

  return c.json({ received: true });
});

/**
 * Verify a Svix webhook signature using the Web Crypto API.
 * Svix signs: `{svix-id}.{svix-timestamp}.{body}`
 */
async function verifySvixSignature(
  secret: string,
  svixId: string,
  svixTimestamp: string,
  body: string,
  svixSignature: string,
): Promise<boolean> {
  try {
    // Svix secret starts with "whsec_" followed by base64
    const secretBytes = base64Decode(secret.replace(/^whsec_/, ""));

    const toSign = `${svixId}.${svixTimestamp}.${body}`;
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(toSign),
    );

    const computedSig = `v1,${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;

    // svixSignature may contain multiple signatures: "v1,sig1 v1,sig2"
    const signatures = svixSignature.split(" ");
    return signatures.some((s) => s === computedSig);
  } catch {
    return false;
  }
}

function base64Decode(str: string): Uint8Array {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export default webhookRoutes;
