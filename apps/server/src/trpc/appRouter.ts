import { router } from "./index";
import { userRouter } from "./userRoutes";
import { accountRouter } from "./accountRouter";
import { escrowRouter, disputeRouter } from "./escrowRouter";
import { messageRouter } from "./messageRouter";

export const appRouter = router({
  user: userRouter,
  account: accountRouter,
  escrow: escrowRouter,
  dispute: disputeRouter,
  message: messageRouter,
});

export type AppRouter = typeof appRouter;
