import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Mail, Lock, User } from "lucide-react";
import { useAuth } from "@/store/auth";
import { trpc } from "@/api/trpc";
import { useNavigate } from "react-router-dom";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

type AuthMode = "login" | "register";

export function AuthForm() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setToken, setUser } = useAuth();
  const navigate = useNavigate();
  const registerMutation = trpc.user.register.useMutation();

  const [formData, setFormData] = useState({ email: "", password: "", username: "", displayName: "" });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    setError(null);
    setIsLoading(true);
    try {
      if (mode === "register") {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
          body: JSON.stringify({ email: formData.email, password: formData.password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.msg ?? "Registration failed");

        const defaultName = formData.email.split("@")[0] ?? "";
        await registerMutation.mutateAsync({
          email: formData.email,
          username: formData.username || defaultName,
          displayName: formData.displayName || formData.username || defaultName,
          supabaseId: data.id ?? "",
        });
        setToken(data.access_token ?? null);
        alert("Account created! Check your email for verification.");
        navigate("/");
      } else {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
          body: JSON.stringify({ email: formData.email, password: formData.password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error_description ?? data.msg ?? "Login failed");

        setToken(data.access_token);
        navigate("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <Card className="shadow-xl border-t-4 border-t-primary">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Sign in to your AccountXchange account"
              : "Join the most secure game account marketplace"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">{error}</div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input id="email" name="email" type="email" value={formData.email} onChange={handleInputChange} className="pl-9" placeholder="name@example.com" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input id="password" name="password" type="password" value={formData.password} onChange={handleInputChange} className="pl-9" placeholder="••••••••" />
            </div>
          </div>
          {mode === "register" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="username" name="username" value={formData.username} onChange={handleInputChange} className="pl-9" placeholder="gamemaster_99" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="displayName">Display Name</Label>
                <Input id="displayName" name="displayName" value={formData.displayName} onChange={handleInputChange} placeholder="Your public name" />
              </div>
            </>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-4 pt-6 border-t">
          <Button onClick={handleSubmit} disabled={isLoading || !formData.email || !formData.password} className="w-full">
            {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : mode === "login" ? "Sign In" : "Create Account"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>Don't have an account? <button onClick={() => { setMode("register"); setError(null); }} className="text-primary hover:underline font-medium">Register now</button></>
            ) : (
              <>Already have an account? <button onClick={() => { setMode("login"); setError(null); }} className="text-primary hover:underline font-medium">Sign In</button></>
            )}
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
