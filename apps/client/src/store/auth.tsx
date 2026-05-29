import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

type User = {
  id: string;
  email: string;
  username: string;
  kycStatus: string;
  role: string;
} | null;

type AuthContextType = {
  user: User;
  setUser: (user: User) => void;
  clearUser: () => void;
  token: string | null;
  setToken: (token: string | null) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User>(() => {
    const stored = localStorage.getItem("ax-user");
    return stored ? JSON.parse(stored) : null;
  });
  const [token, setTokenState] = useState<string | null>(() => localStorage.getItem("sb-access-token"));

  const setUser = useCallback((u: User) => {
    setUserState(u);
    if (u) localStorage.setItem("ax-user", JSON.stringify(u));
    else localStorage.removeItem("ax-user");
  }, []);

  const clearUser = useCallback(() => {
    setUserState(null);
    setTokenState(null);
    localStorage.removeItem("ax-user");
    localStorage.removeItem("sb-access-token");
  }, []);

  const setToken = useCallback((t: string | null) => {
    setTokenState(t);
    if (t) localStorage.setItem("sb-access-token", t);
    else localStorage.removeItem("sb-access-token");
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, clearUser, token, setToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
