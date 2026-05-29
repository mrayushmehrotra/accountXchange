import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, User, IdCard, MapPin, FileText, Loader2 } from "lucide-react";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";
import { useNavigate } from "react-router-dom";

const STEPS = [
  { id: "personal", title: "Personal Information", icon: User },
  { id: "identity", title: "Identity Verification", icon: IdCard },
  { id: "address", title: "Address", icon: MapPin },
  { id: "review", title: "Final Review", icon: FileText },
];

export function KycForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitKyc = trpc.user.submitKyc.useMutation();

  const [formData, setFormData] = useState({
    fullName: "", dateOfBirth: "", govIdType: "aadhaar", govIdNumber: "",
    address: "", city: "", country: "India", consent: false,
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleSubmit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await submitKyc.mutateAsync({
        fullName: formData.fullName,
        dateOfBirth: formData.dateOfBirth,
        govIdType: formData.govIdType as "aadhaar" | "passport" | "pan" | "voter_id" | "driving_license",
        govIdNumber: formData.govIdNumber,
        address: formData.address,
        city: formData.city,
        country: formData.country,
      });
      alert("KYC submitted successfully! Please wait for review.");
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center">
        <h2 className="text-xl font-bold">Please sign in first</h2>
        <Button className="mt-4" onClick={() => navigate("/auth")}>Sign In</Button>
      </div>
    );
  }

  if (user.kycStatus === "approved") {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
        <h2 className="text-2xl font-bold">KYC Already Approved</h2>
        <p className="text-muted-foreground">Your identity has been verified. You can buy and sell on the platform.</p>
        <Button onClick={() => navigate("/")}>Go to Marketplace</Button>
      </div>
    );
  }

  const CurrentStepComponent = () => {
    const step = STEPS[currentStep];
    if (!step) return null;
    switch (step.id) {
      case "personal":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name (as on Govt ID)</Label>
              <Input id="fullName" name="fullName" value={formData.fullName} onChange={handleInputChange} placeholder="John Doe" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">Date of Birth</Label>
              <Input id="dateOfBirth" name="dateOfBirth" type="date" value={formData.dateOfBirth} onChange={handleInputChange} />
            </div>
          </div>
        );
      case "identity":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>ID Type</Label>
              <Select value={formData.govIdType} onValueChange={(v) => setFormData((prev) => ({ ...prev, govIdType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="aadhaar">Aadhaar</SelectItem>
                  <SelectItem value="passport">Passport</SelectItem>
                  <SelectItem value="pan">PAN Card</SelectItem>
                  <SelectItem value="voter_id">Voter ID</SelectItem>
                  <SelectItem value="driving_license">Driving License</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="govIdNumber">ID Number</Label>
              <Input id="govIdNumber" name="govIdNumber" value={formData.govIdNumber} onChange={handleInputChange} placeholder="XXXXXXXXXX" />
            </div>
          </div>
        );
      case "address":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <textarea id="address" name="address" value={formData.address} onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="123 Main St, Area, City"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" name="city" value={formData.city} onChange={handleInputChange} placeholder="Mumbai" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input id="country" name="country" value={formData.country} onChange={handleInputChange} placeholder="India" />
            </div>
          </div>
        );
      case "review":
        return (
          <div className="space-y-6">
            <div className="bg-muted p-4 rounded-lg space-y-3 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium text-muted-foreground">Full Name</span>
                <span>{formData.fullName}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium text-muted-foreground">DOB</span>
                <span>{formData.dateOfBirth}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium text-muted-foreground">ID Type</span>
                <span className="capitalize">{formData.govIdType}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium text-muted-foreground">ID Number</span>
                <span>{formData.govIdNumber.replace(/.(?=.{4})/g, "*")}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-muted-foreground">Address</span>
                <span className="text-right max-w-[200px] truncate">{formData.address}</span>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <input type="checkbox" id="consent" className="mt-1"
                checked={formData.consent}
                onChange={(e) => setFormData((prev) => ({ ...prev, consent: e.target.checked }))}
              />
              <Label htmlFor="consent" className="text-sm text-muted-foreground">
                I certify that the information provided is true and correct.
              </Label>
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
          <CardTitle className="text-2xl font-bold">{STEPS[currentStep]?.title}</CardTitle>
          <CardDescription>Please provide the following information to verify your identity.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md mb-4">{error}</div>}
          <CurrentStepComponent />
        </CardContent>
        <CardFooter className="flex justify-between pt-6 border-t">
          <Button variant="outline" onClick={prevStep} disabled={currentStep === 0 || isSubmitting}>Back</Button>
          {currentStep === STEPS.length - 1 ? (
            <Button onClick={handleSubmit} disabled={!formData.consent || isSubmitting} className="bg-primary text-white px-8">
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : "Submit KYC"}
            </Button>
          ) : (
            <Button onClick={nextStep} disabled={isSubmitting} className="bg-primary text-white px-8">Next Step</Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
