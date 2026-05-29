import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";
import { ShieldCheck, Gamepad2, Eye, Loader2, ShoppingCart } from "lucide-react";

export function AccountDetail() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();

  const { data: listing, isLoading } = trpc.account.getListing.useQuery({ id: id! }, { enabled: !!id });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-2xl font-bold">Listing Not Found</h2>
        <p className="text-muted-foreground">This listing may have been removed or is no longer available.</p>
        <Button onClick={() => navigate("/")}>Back to Marketplace</Button>
      </div>
    );
  }

  const variationData = listing.gameVariationData as Record<string, unknown> | null;

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <Button variant="ghost" onClick={() => navigate("/")} className="mb-6">&larr; Back to Marketplace</Button>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-6">
          <div className="aspect-video bg-muted rounded-xl overflow-hidden">
            {(listing.screenshotUrls as string[])?.[0] ? (
              <img src={(listing.screenshotUrls as string[])[0]} alt={listing.title} className="object-cover w-full h-full" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                <Gamepad2 size={64} />
              </div>
            )}
          </div>

          <div>
            <h1 className="text-3xl font-bold text-slate-900">{listing.title}</h1>
            <p className="text-muted-foreground mt-2">{listing.description}</p>
          </div>

          {variationData && Object.keys(variationData).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Account Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  {Object.entries(variationData).map(([key, value]) => (
                    <div key={key} className="border-b pb-2">
                      <dt className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}</dt>
                      <dd className="font-medium">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-lg border-t-4 border-t-primary sticky top-24">
            <CardHeader>
              <CardTitle className="text-3xl font-bold text-slate-900">${listing.price}</CardTitle>
              <CardDescription>Listed by verified seller</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-green-500" />
                <span>KYC Verified Seller</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Eye className="h-4 w-4" />
                <span>{listing.viewCount} views</span>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 text-sm text-blue-800">
                <p className="font-medium mb-1">🔒 Secure Escrow</p>
                <p>Your payment is held in escrow until you confirm receipt of credentials.</p>
              </div>
            </CardContent>
            {token ? (
              <div className="px-6 pb-6 space-y-3">
                <Button className="w-full h-12 text-lg" onClick={() => navigate(`/checkout?listingId=${listing.id}`)}>
                  <ShoppingCart className="mr-2 h-5 w-5" /> Buy Now
                </Button>
              </div>
            ) : (
              <div className="px-6 pb-6">
                <Button className="w-full" variant="outline" onClick={() => navigate("/auth")}>
                  Sign in to Purchase
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
