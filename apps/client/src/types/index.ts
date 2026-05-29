import type { AppRouter } from "../../../../apps/server/src/trpc/appRouter";

export type { AppRouter };
export type RouterOutput = {
  [K in keyof AppRouter]: AppRouter[K] extends { _def: { _output_out: infer O } }
    ? O
    : never;
};
