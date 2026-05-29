import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/store/auth";
import { useCurrentUser } from "@/hooks/useUser";
import { ShieldCheck, Menu, X } from "lucide-react";
import { useState } from "react";

export function Navbar() {
  const { user, clearUser, token } = useAuth();
  const { isLoading } = useCurrentUser();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    clearUser();
    navigate("/auth");
  };

  return (
    <nav className="border-b bg-background sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-xl">
          <ShieldCheck className="h-6 w-6 text-primary" />
          AccountXchange
        </Link>

        <div className="hidden md:flex items-center gap-6">
          <Link to="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            Marketplace
          </Link>
          {token && (
            <>
              <Link to="/sell" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Sell
              </Link>
              <Link to="/transactions" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                My Transactions
              </Link>
              {user?.role === "admin" && (
                <Link to="/admin" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Admin
                </Link>
              )}
            </>
          )}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {isLoading ? (
            <div className="h-8 w-20 bg-muted animate-pulse rounded-md" />
          ) : token ? (
            <>
              <Link to="/kyc">
                <Button variant="outline" size="sm">
                  {user?.kycStatus === "approved" ? "KYC ✓" : "KYC"}
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <Link to="/auth">
              <Button size="sm">Sign In</Button>
            </Link>
          )}
        </div>

        <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t p-4 space-y-3 bg-background">
          <Link to="/" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>Marketplace</Link>
          {token && (
            <>
              <Link to="/sell" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>Sell</Link>
              <Link to="/transactions" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>My Transactions</Link>
              {user?.role === "admin" && (
                <Link to="/admin" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>Admin</Link>
              )}
              <Link to="/kyc" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>KYC</Link>
              <button className="block text-sm font-medium text-destructive" onClick={() => { handleLogout(); setMobileOpen(false); }}>
                Logout
              </button>
            </>
          )}
          {!token && (
            <Link to="/auth" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>Sign In</Link>
          )}
        </div>
      )}
    </nav>
  );
}
