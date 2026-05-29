/**
 * Client entry point — serves the React SPA via Bun's native HTML router.
 * Do NOT add business logic here. Keep it as a thin server bootstrapper.
 */
import { serve } from "bun";
import index from "./index.html";

const server = serve({
  routes: {
    // All routes handled by the React SPA (react-router-dom)
    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

// Use structured log format consistent with backend audit.ts
console.log(
  JSON.stringify({
    level: "info",
    event: "client.server_started",
    url: server.url.toString(),
    ts: new Date().toISOString(),
  })
);
