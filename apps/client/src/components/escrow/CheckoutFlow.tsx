import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Loader2, ShieldCheck, FileText, Lock, AlertCircle } from "lucide-react";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Step = "legal" | "payment" | "success";

export function CheckoutFlow() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const listingId = searchParams.get("listingId");

  const [step, setStep] = useState<Step>("legal");
  const [hasSigned, setHasSigned] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [escrowId, setEscrowId] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);

  const initiatePurchase = trpc.escrow.initiatePurchase.useMutation();
  const confirmPayment = trpc.escrow.confirmPayment.useMutation();
  const signLegalNotice = trpc.escrow.signLegalNotice.useMutation();

  const { data: listing } = trpc.account.getListing.useQuery(
    { id: listingId! },
    { enabled: !!listingId }
  );

  if (!token || !user) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold">Please sign in to purchase</h2>
        <Button onClick={() => navigate("/auth")}>Sign In</Button>
      </div>
    );
  }

  if (!listingId || !listing) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold">No listing selected</h2>
        <Button onClick={() => navigate("/")}>Browse Marketplace</Button>
      </div>
    );
  }

  const handleSignAndPay = async () => {
    setError(null);
    setIsProcessing(true);
    try {
      const result = await initiatePurchase.mutateAsync({ listingId });
      setEscrowId(result.escrowId);
      setAmount(result.amount);

      if (typeof window.Razorpay !== "undefined") {
        const rzp = new window.Razorpay({
          key: import.meta.env.VITE_RAZORPAY_KEY_ID ?? "",
          amount: result.amount * 100,
          currency: "INR",
          name: "AccountXchange",
          description: `Purchase - ${listing.title}`,
          handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
            await confirmPayment.mutateAsync({
              escrowId: result.escrowId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            await signLegalNotice.mutateAsync({ transactionId: result.escrowId });
            setStep("success");
          },
          modal: { ondismiss: () => setIsProcessing(false) },
          prefill: { email: user.email, contact: (user as Record<string, string>).phoneNumber ?? "" },
          theme: { color: "#6366f1" },
        });
        rzp.open();
      } else {
        await confirmPayment.mutateAsync({
          escrowId: result.escrowId,
          razorpayOrderId: "mock_order",
          razorpayPaymentId: "mock_payment",
          razorpaySignature: "mock_sig",
        });
        await signLegalNotice.mutateAsync({ transactionId: result.escrowId });
        setStep("success");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment initiation failed");
    } finally {
      setIsProcessing(false);
    }
  };

  if (step === "success") {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-6">
        <div className="bg-green-100 text-green-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto">
          <ShieldCheck size={40} />
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Payment Secured!</h1>
        <p className="text-muted-foreground">
          Your funds are held in escrow. The seller has been notified to provide the account credentials.
        </p>
        <div className="bg-slate-50 p-6 rounded-xl border text-left space-y-4">
          <h3 className="font-semibold text-slate-900">What happens next?</h3>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li className="flex items-center gap-3"><div className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center text-[10px] font-bold">1</div> Payment held in Escrow</li>
            <li className="flex items-center gap-3"><div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-bold">2</div> Seller sends credentials securely</li>
            <li className="flex items-center gap-3"><div className="w-6 h-6 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[10px] font-bold">3</div> You verify and confirm account access</li>
            <li className="flex items-center gap-3"><div className="w-6 h-6 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[10px] font-bold">4</div> Funds released to the seller</li>
          </ul>
        </div>
        <div className="flex gap-4 justify-center">
          <Button onClick={() => navigate("/transactions")}>View My Transactions</Button>
          <Button variant="outline" onClick={() => navigate("/")}>Back to Marketplace</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-xl">
          <FileText size={24} />
          <h2>Legal Transfer Notice</h2>
        </div>
        <div className="bg-white border rounded-lg p-8 shadow-sm font-serif text-slate-800 min-h-[500px]">
          <div className="text-center mb-8">
            <h1 className="text-xl font-bold uppercase underline decoration-double">Digital Asset Transfer Notice</h1>
          </div>
          <div className="space-y-6 text-sm">
            <section>
              <p className="font-bold uppercase text-xs border-b mb-2">Asset</p>
              <p>Account: {listing.title}</p>
              <p>Transaction Value: ${listing.price} USD</p>
            </section>
            <section className="text-xs leading-relaxed">
              <p className="font-bold uppercase text-xs border-b mb-2">Legal Obligation</p>
              <p>
                By signing this notice, the Seller agrees that the ownership of the aforementioned digital asset is transferred
                entirely to the Buyer. Any attempt to recover the account through support tickets, recovery emails, or security
                questions after the escrow release will be treated as financial fraud.
              </p>
            </section>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <Card className="shadow-xl border-t-4 border-t-primary">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Secure Checkout</CardTitle>
            <CardDescription>Complete the agreement and secure funds in escrow.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md flex items-center gap-2">
                <AlertCircle className="h-4 w-4" /> {error}
              </div>
            )}
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex gap-3 text-blue-800 text-sm">
              <Lock className="h-5 w-5 shrink-0" />
              <p>Your payment is held in <strong>Escrow</strong>. The seller only receives funds after you confirm the account is safe.</p>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg border bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-full text-primary"><FileText size={18} /></div>
                  <div>
                    <p className="text-sm font-medium">Legal Notice Reviewed</p>
                    <p className="text-xs text-muted-foreground">Digitally binding agreement</p>
                  </div>
                </div>
                <Checkbox checked={hasSigned} onCheckedChange={(val) => setHasSigned(!!val)} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg border bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-full text-primary"><ShieldCheck size={18} /></div>
                  <div>
                    <p className="text-sm font-medium">Secure Payment</p>
                    <p className="text-xs text-muted-foreground">Powered by Razorpay Escrow</p>
                  </div>
                </div>
                <span className="text-lg font-bold">${listing.price}</span>
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 pt-6 border-t">
            {!hasSigned ? (
              <Button disabled className="w-full bg-slate-200 text-slate-500 cursor-not-allowed">
                Please sign the legal notice first
              </Button>
            ) : (
              <Button onClick={handleSignAndPay} disabled={isProcessing} className="w-full bg-primary text-white h-12 text-lg font-bold">
                {isProcessing ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Processing...</> : `Pay $${listing.price} & Secure Asset`}
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
