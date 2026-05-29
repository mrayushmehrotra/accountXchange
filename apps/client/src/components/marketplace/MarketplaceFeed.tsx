import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, ShieldCheck, Gamepad2, Tag, Filter, Loader2 } from "lucide-react";
import { trpc } from "@/api/trpc";
import { useAuth } from "@/store/auth";

export function MarketplaceFeed() {
  const { token } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [gameFilter, setGameFilter] = useState("all");
  const [priceRange, setPriceRange] = useState("all");

  const { data: listings, isLoading } = trpc.account.getListings.useQuery({
    page: 1,
    limit: 50,
  });

  const { data: games } = trpc.account.getGames.useQuery();

  const filteredListings = (listings ?? []).filter((listing) => {
    const matchesSearch = listing.title.toLowerCase().includes(searchQuery.toLowerCase())
      || (listing.gameName?.toLowerCase() ?? "").includes(searchQuery.toLowerCase());
    const matchesGame = gameFilter === "all" || listing.gameSlug === gameFilter;
    const price = parseFloat(listing.price);
    const matchesPrice = priceRange === "all"
      || (priceRange === "low" ? price < 100 : price >= 100);
    return matchesSearch && matchesGame && matchesPrice;
  });

  return (
    <div className="max-w-7xl mx-auto py-12 px-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Marketplace</h1>
          <p className="text-muted-foreground mt-2">Discover verified game accounts from trusted sellers.</p>
        </div>
        {token && (
          <Link to="/sell">
            <Button className="bg-primary text-white hover:bg-primary/90 px-6">
              <Gamepad2 className="mr-2 h-4 w-4" /> List Your Account
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <Card className="shadow-sm border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Filter size={18} /> Filters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search..." className="pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Game</Label>
                <Select value={gameFilter} onValueChange={setGameFilter}>
                  <SelectTrigger><SelectValue placeholder="All Games" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Games</SelectItem>
                    {(games ?? []).map((g) => (
                      <SelectItem key={g.id} value={g.slug}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Price Range</Label>
                <Select value={priceRange} onValueChange={setPriceRange}>
                  <SelectTrigger><SelectValue placeholder="Any Price" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any Price</SelectItem>
                    <SelectItem value="low">Under $100</SelectItem>
                    <SelectItem value="high">$100+</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredListings.length > 0 ? filteredListings.map((listing) => (
                <Link key={listing.id} to={`/listing/${listing.id}`}>
                  <Card className="group cursor-pointer hover:shadow-md transition-all border-slate-200 overflow-hidden">
                    <div className="relative aspect-video bg-muted overflow-hidden">
                      {(listing.screenshotUrls as string[])?.[0] ? (
                        <img src={(listing.screenshotUrls as string[])[0]} alt={listing.title} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                          <Gamepad2 size={40} />
                        </div>
                      )}
                      <div className="absolute top-2 right-2">
                        <div className="bg-green-500 text-white px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-sm">
                          <ShieldCheck size={10} /> VERIFIED
                        </div>
                      </div>
                    </div>
                    <CardHeader className="p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-xs font-semibold text-primary uppercase tracking-wider">{listing.gameName}</p>
                          <CardTitle className="text-lg font-bold line-clamp-1">{listing.title}</CardTitle>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-slate-900">${listing.price}</p>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 space-y-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Gamepad2 size={14} />
                        <span>Seller: {listing.sellerUsername}</span>
                      </div>
                    </CardContent>
                    <CardFooter className="p-4 border-t bg-slate-50/50">
                      <Button className="w-full group-hover:bg-primary transition-colors">View Details</Button>
                    </CardFooter>
                  </Card>
                </Link>
              )) : (
                <div className="col-span-full py-20 text-center space-y-3">
                  <Search className="h-16 w-16 mx-auto text-muted-foreground" />
                  <h3 className="text-lg font-medium text-slate-900">No listings found</h3>
                  <p className="text-muted-foreground">Try adjusting your filters.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
