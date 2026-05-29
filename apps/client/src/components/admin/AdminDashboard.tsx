import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShieldAlert, UserCheck, Gavel, Users, LayoutDashboard, Search, Loader2 } from "lucide-react";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";
import { useNavigate } from "react-router-dom";

type AdminUser = {
  id: string;
  username: string | null;
  email: string;
  kycStatus: string;
  role: string;
};

export function AdminDashboard() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: usersData, isLoading } = trpc.user.adminGetAllUsers.useQuery(
    { page: 1, limit: 50 },
    { enabled: !!token && user?.role === "admin" }
  );

  const adminReviewKyc = trpc.user.adminReviewKyc.useMutation();
  const adminBanUser = trpc.user.adminBanUser.useMutation();
  const utils = trpc.useUtils();

  if (!token || !user) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center">
        <h2 className="text-xl font-bold">Please sign in</h2>
        <Button className="mt-4" onClick={() => navigate("/auth")}>Sign In</Button>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <ShieldAlert className="h-16 w-16 text-destructive mx-auto" />
        <h2 className="text-xl font-bold">Access Denied</h2>
        <p className="text-muted-foreground">You do not have admin privileges.</p>
        <Button onClick={() => navigate("/")}>Back to Marketplace</Button>
      </div>
    );
  }

  const handleReviewKyc = async (userId: string, decision: "approved" | "rejected") => {
    try {
      await adminReviewKyc.mutateAsync({ userId, decision });
      utils.user.adminGetAllUsers.invalidate();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to review KYC");
    }
  };

  const handleBanUser = async (userId: string) => {
    const reason = prompt("Enter ban reason (min 10 characters):");
    if (!reason || reason.length < 10) return alert("Ban reason must be at least 10 characters.");
    try {
      await adminBanUser.mutateAsync({ userId, reason });
      utils.user.adminGetAllUsers.invalidate();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to ban user");
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-12 px-4 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <LayoutDashboard className="text-primary" /> Admin Control Plane
          </h1>
          <p className="text-muted-foreground">Manage platform security, verify users, and resolve disputes.</p>
        </div>
        <div className="bg-slate-100 p-2 rounded-lg flex items-center gap-2 text-sm font-medium border">
          <ShieldAlert size={16} /> System: <span className="text-green-600">Healthy</span>
        </div>
      </div>

      <Tabs defaultValue="kyc" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="kyc" className="flex items-center gap-2"><UserCheck size={16} /> KYC Review</TabsTrigger>
          <TabsTrigger value="users" className="flex items-center gap-2"><Users size={16} /> Users</TabsTrigger>
          <TabsTrigger value="disputes" className="flex items-center gap-2"><Gavel size={16} /> Disputes</TabsTrigger>
        </TabsList>

        <TabsContent value="kyc" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>KYC Verification Queue</CardTitle>
                <CardDescription>Review and approve user identities.</CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search users..." className="pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>KYC Status</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(usersData ?? []).filter((u: AdminUser) =>
                      (u.username ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                      u.email.toLowerCase().includes(searchQuery.toLowerCase())
                    ).map((u: AdminUser) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.username}</TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            u.kycStatus === "approved" ? "bg-green-100 text-green-700" :
                            u.kycStatus === "rejected" ? "bg-red-100 text-red-700" :
                            "bg-amber-100 text-amber-700"
                          }`}>{u.kycStatus?.toUpperCase()}</span>
                        </TableCell>
                        <TableCell>{u.role}</TableCell>
                        <TableCell className="text-right space-x-2">
                          {u.kycStatus === "submitted" && (
                            <>
                              <Button size="sm" className="bg-green-600 text-white" onClick={() => handleReviewKyc(u.id, "approved")}>Approve</Button>
                              <Button variant="destructive" size="sm" onClick={() => handleReviewKyc(u.id, "rejected")}>Reject</Button>
                            </>
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleBanUser(u.id)}>Ban</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader><CardTitle>User Management</CardTitle><CardDescription>Moderation and access control.</CardDescription></CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-center py-8">User management details coming soon.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="disputes">
          <Card>
            <CardHeader><CardTitle>Disputes</CardTitle><CardDescription>Review and adjudicate disputes.</CardDescription></CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-center py-8">Dispute management coming soon.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
