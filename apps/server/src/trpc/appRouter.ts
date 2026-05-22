import { eq } from "drizzle-orm";
import { db } from "../db/init";
import { user } from "../db/schema";
import { router, publicProcedure } from "./index";
import z from "zod";
export const appRouter = router({
  getAllUsers: publicProcedure.query(async () => {
    const users = await db.select().from(user);
    return users;
  }),

  getUser: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      if (input.id === undefined) return;
      const users = await db.select().from(user).where(eq(user.id, input.id));
      return users;
    }),
});

export type AppRouter = typeof appRouter;
