import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "./trpc/appRouter";
import { createContext } from "./trpc/context";
import { verifySupabaseToken } from "./lib/supabase";

const app = new Hono();

// ─── Global Middleware ────────────────────────────────────────────────────────

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:3000",
    allowHeaders: ["Content-Type", "Authorization", "x-user-id"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    credentials: true,
  })
);

// ─── Auth Middleware: Verifies Supabase JWT and injects x-user-id header ─────

app.use("/trpc/*", async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const user = await verifySupabaseToken(token);
    if (user) {
      // Inject supabase user ID so context can resolve the DB user
      c.req.raw.headers.set?.("x-user-id", user.id);
    }
  }
  await next();
});

// ─── tRPC Handler ─────────────────────────────────────────────────────────────

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContext(c.req),
  })
);

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get("/", (c) => {
  return c.json({
    status: "ok",
    service: "AccountXchange API",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", (c) => c.json({ status: "healthy" }));

export default {
  port: parseInt(process.env.PORT ?? "8989"),
  fetch: app.fetch,
};
