/**
 * worker/src/routes/credits.ts
 *
 * GET /api/credits — return current user's credit balance and plan info
 */

import { Hono } from "hono";
import type { AppVariables, Env } from "../types";
import { getCredits } from "../services/project";

const creditRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

creditRoutes.get("/", async (c) => {
  const userId = c.get("userId");
  const credits = await getCredits(c.env, userId);
  return c.json(credits);
});

export default creditRoutes;
