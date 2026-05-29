import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { createTRPCReact } from "@trpc/react-query";
import { useState } from "react";
import { AuthProvider } from "./store/auth";
import { trpc } from "./api/trpc";
import { Layout } from "./components/common/Layout";
import { MarketplaceFeed } from "./components/marketplace/MarketplaceFeed";
import { AuthForm } from "./components/auth/AuthForm";
import { KycForm } from "./components/auth/KycForm";
import { SellAccountWizard } from "./components/marketplace/SellAccountWizard";
import { CheckoutFlow } from "./components/escrow/CheckoutFlow";
import { MyTransactions } from "./pages/MyTransactions";
import { AccountDetail } from "./pages/AccountDetail";
import { AdminDashboard } from "./components/admin/AdminDashboard";
import "./index.css";

const API_URL =
  (typeof import.meta !== "undefined" && (import.meta as unknown as Record<string, unknown>).env
    ? ((import.meta as unknown as Record<string, unknown>).env as Record<string, string>).VITE_API_URL
    : null) ?? "http://localhost:8989";

export function App() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } }));
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: `${API_URL}/trpc`,
          headers() {
            const token = typeof localStorage !== "undefined" ? localStorage.getItem("sb-access-token") : null;
            return token ? { Authorization: `Bearer ${token}` } : {};
          },
        }),
      ],
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<MarketplaceFeed />} />
                <Route path="/auth" element={<AuthForm />} />
                <Route path="/kyc" element={<KycForm />} />
                <Route path="/sell" element={<SellAccountWizard />} />
                <Route path="/checkout" element={<CheckoutFlow />} />
                <Route path="/listing/:id" element={<AccountDetail />} />
                <Route path="/transactions" element={<MyTransactions />} />
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
