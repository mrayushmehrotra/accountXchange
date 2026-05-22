import { initTRPC } from "@trpc/server";

const HonoContext = {
  session: null,
};

const t = initTRPC.context<typeof HonoContext>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
