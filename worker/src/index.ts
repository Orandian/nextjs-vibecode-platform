/**
 * worker/src/index.ts
 *
 * Hono app entry point for the Cloudflare Worker.
 * Registers CORS, auth middleware, and all route groups.
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env, AppVariables } from "./types";
import { authMiddleware } from "./middleware/auth";
import projectRoutes from "./routes/project";
import generateRoutes from "./routes/generate";
import chatRoutes from "./routes/chat";
import creditRoutes from "./routes/credits";
import webhookRoutes from "./routes/webhooks";

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// ─── CORS ────────────────────────────────────────────────────────────────────
app.use("*", async (c, next) => {
  const allowedOrigins = c.env.FRONTEND_URL || "http://localhost:3000";

  const middleware = cors({
    origin: allowedOrigins,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
    credentials: true,
  });

  return middleware(c, next);
});

// ─── Health ───────────────────────────────────────────────────────────────────
app.get("/health", (c) =>
  c.json({ status: "OK", timestamp: Date.now() }),
);

// ─── Public routes (no auth) ──────────────────────────────────────────────────
app.route("/api/webhooks", webhookRoutes);

// ─── Protected routes ─────────────────────────────────────────────────────────
app.use("/api/*", authMiddleware);

app.route("/api/projects", projectRoutes);
app.route("/api/generate", generateRoutes);
app.route("/api/chat", chatRoutes);
app.route("/api/credits", creditRoutes);

export default app;
