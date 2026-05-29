import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "../../../../apps/server/src/trpc/appRouter";

export const trpc = createTRPCReact<AppRouter>();
export type { AppRouter };
