import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";
import { Loader2, ArrowLeft, Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  created: "bg-slate-100 text-slate-700",
  funded: "bg-blue-100 text-blue-700",
  credentials_submitted: "bg-amber-100 text-amber-700",
  buyer_confirmed: "bg-purple-100 text-purple-700",
  warranty_hold: "bg-cyan-100 text-cyan-700",
  released: "bg-green-100 text-green-700",
  refunded: "bg-red-100 text-red-700",
  disputed: "bg-orange-100 text-orange-700",
};

const STATUS_ICONS: Record<string, typeof Clock> = {
  created: Clock,
  funded: Clock,
  credentials_submitted: Clock,
  buyer_confirmed: Clock,
  warranty_hold: Clock,
  released: CheckCircle2,
  refunded: XCircle,
  disputed: AlertTriangle,
};

export function MyTransactions() {
  const { token } = useAuth();

  if (!token) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center">
        <h2 className="text-xl font-bold">Please sign in</h2>
        <p className="text-muted-foreground mt-2">You need to be logged in to view your transactions.</p>
        <Link to="/auth"><Button className="mt-4">Sign In</Button></Link>
      </div>
    );
  }

  return <TransactionsList />;
}

function TransactionsList() {
  const { data: user } = trpc.user.me.useQuery();

  if (!user) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 space-y-8">
      <div className="flex items-center gap-4">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Transactions</h1>
          <p className="text-muted-foreground">Track your escrow transactions and disputes.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>All your buy/sell transactions on the platform.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="text-center py-12 text-muted-foreground">
              <p>Transaction history will appear here once you make a purchase or sale.</p>
              <Link to="/"><Button variant="link">Browse Marketplace</Button></Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
