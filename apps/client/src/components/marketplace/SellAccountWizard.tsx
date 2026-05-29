import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Tag, CheckCircle2, Gamepad2, AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";

const STEPS = [
  { id: "game", title: "Select Game", icon: Gamepad2 },
  { id: "details", title: "Account Details", icon: FileText },
  { id: "pricing", title: "Set Price", icon: Tag },
  { id: "security", title: "Security Checklist", icon: ShieldCheck },
];

interface SecurityChecks {
  recoveryEmailChanged: boolean;
  twoFactorDisabled: boolean;
}

export function SellAccountWizard() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const createListing = trpc.account.createListing.useMutation();
  const { data: games } = trpc.account.getGames.useQuery();

  const [formData, setFormData] = useState({
    gameId: "", title: "", description: "", price: "",
    securityChecks: { recoveryEmailChanged: false, twoFactorDisabled: false },
  });

  const [variationData, setVariationData] = useState<Record<string, unknown>>({});

  if (!token || !user) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold">Please sign in to sell</h2>
        <Button onClick={() => navigate("/auth")}>Sign In</Button>
      </div>
    );
  }

  if (user.kycStatus !== "approved") {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <AlertCircle className="h-16 w-16 text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold">KYC Required</h2>
        <p className="text-muted-foreground">Your KYC must be approved before you can create a listing.</p>
        <Button onClick={() => navigate("/kyc")}>Complete KYC</Button>
      </div>
    );
  }

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleSubmit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await createListing.mutateAsync({
        gameId: formData.gameId,
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        gameVariationData: variationData,
        screenshotUrls: [],
        recoveryEmailChanged: formData.securityChecks.recoveryEmailChanged,
        twoFactorDisabled: formData.securityChecks.twoFactorDisabled,
      });
      alert("Listing created successfully!");
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create listing");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (key: keyof SecurityChecks, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      securityChecks: { ...prev.securityChecks, [key]: checked },
    }));
  };

  const allSecurityChecked = Object.values(formData.securityChecks).every(Boolean);

  const CurrentStepContent = () => {
    const step = STEPS[currentStep];
    if (!step) return null;
    switch (step.id) {
      case "game":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Choose Game</Label>
              <Select value={formData.gameId} onValueChange={(val) => setFormData((prev) => ({ ...prev, gameId: val }))}>
                <SelectTrigger><SelectValue placeholder="Select a game" /></SelectTrigger>
                <SelectContent>
                  {(games ?? []).map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      case "details":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Listing Title</Label>
              <Input id="title" name="title" value={formData.title} onChange={handleInputChange} placeholder="e.g. Maxed TH 15 with 2000+ Walls" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" value={formData.description} onChange={handleInputChange} placeholder="List important skins, items, and achievements..." />
            </div>
          </div>
        );
      case "pricing":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price (USD)</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                <Input id="price" name="price" type="number" value={formData.price} onChange={handleInputChange} className="pl-7" placeholder="0.00" />
              </div>
              <p className="text-xs text-muted-foreground">5% platform fee applies. Funds held in escrow.</p>
            </div>
          </div>
        );
      case "security":
        return (
          <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex gap-3 text-amber-800 text-sm">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <p><strong>Critical:</strong> Remove all recovery methods to prevent account recovery scams.</p>
            </div>
            <div className="space-y-4">
              {([
                { key: "recoveryEmailChanged" as const, label: "Recovery Email Updated", desc: "Changed to buyer's email or neutral account." },
                { key: "twoFactorDisabled" as const, label: "Two-Factor (2FA) Disabled", desc: "2FA removed or transferred for smooth handover." },
              ]).map(({ key, label, desc }) => (
                <div key={key} className="flex items-center space-x-3 p-3 rounded-lg border bg-slate-50">
                  <Checkbox id={key} checked={formData.securityChecks[key]} onCheckedChange={(val) => handleCheckboxChange(key, !!val)} />
                  <div className="grid gap-1.5 leading-none">
                    <Label htmlFor={key} className="font-medium cursor-pointer">{label}</Label>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <div className="flex justify-between mb-8 relative">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isActive = idx === currentStep;
          const isCompleted = idx < currentStep;
          return (
            <div key={step.id} className="flex flex-col items-center z-10">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isActive ? "bg-primary text-white ring-4 ring-primary/20" : isCompleted ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"}`}>
                {isCompleted ? <CheckCircle2 size={20} /> : <Icon size={20} />}
              </div>
              <span className={`text-xs mt-2 font-medium ${isActive ? "text-primary" : "text-muted-foreground"}`}>{step.title}</span>
            </div>
          );
        })}
        <div className="absolute top-5 left-0 w-full h-0.5 bg-muted -z-0">
          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }} />
        </div>
      </div>

      <Card className="shadow-xl border-t-4 border-t-primary">
        <CardHeader>
          <CardTitle className="text-2xl font-bold">{STEPS[currentStep]?.title ?? ""}</CardTitle>
          <CardDescription>
            {currentStep === 0 ? "Select the game your account belongs to." :
             currentStep === 1 ? "Describe your account and its features." :
             currentStep === 2 ? "Set your asking price." :
             "Complete the security checklist."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md mb-4">{error}</div>}
          <CurrentStepContent />
        </CardContent>
        <CardFooter className="flex justify-between pt-6 border-t">
          <Button variant="outline" onClick={prevStep} disabled={currentStep === 0 || isSubmitting}>Back</Button>
          {currentStep === STEPS.length - 1 ? (
            <Button onClick={handleSubmit} disabled={!allSecurityChecked || isSubmitting} className="bg-primary text-white px-8">
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Listing...</> : "Publish Listing"}
            </Button>
          ) : (
            <Button onClick={nextStep} disabled={isSubmitting} className="bg-primary text-white px-8">Next Step</Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
