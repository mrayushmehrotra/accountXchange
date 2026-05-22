import { Hono } from "hono";
import { logger } from "hono/logger";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "./trpc/appRouter";

const app = new Hono();
app.use(logger());

app.use("/trpc/*", trpcServer({ router: appRouter }));

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

export default {
  port: 8989,
  fetch: app.fetch,
};
