"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SummaryCards } from "@/components/summary-cards";
import { OpenPositions } from "@/components/open-positions";
import { WinningTradesTable } from "@/components/winning-trades-table";
import { LosingTradesTable } from "@/components/losing-trades-table";
import { EquityCurve } from "@/components/equity-curve";
import { CloseTradeDialog } from "@/components/close-trade-dialog";
import { DateRangeFilter, getDefaultDateRange } from "@/components/date-range-filter";
import type { DateRange } from "@/components/date-range-filter";
import { Crosshair, TrendingUp, TrendingDown, LineChart } from "lucide-react";
import { format } from "date-fns";
import type { Trade, Profile } from "@/types/database";

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [closingTrade, setClosingTrade] = useState<Trade | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultDateRange);
  const supabase = createClient();

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, tradesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("trades")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    if (profileRes.data) setProfile(profileRes.data as Profile);
    if (tradesRes.data) setTrades(tradesRes.data as Trade[]);
  }, [supabase]);

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trades" },
        () => fetchData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData, supabase]);

  const filteredTrades = trades.filter((t) => {
    const tradeDate = new Date(t.entry_date);
    return tradeDate >= dateRange.from && tradeDate <= dateRange.to;
  });

  const openTrades = filteredTrades.filter((t) => t.status === "open");

  function handleCloseTrade(trade: Trade) {
    setClosingTrade(trade);
    setDialogOpen(true);
  }

  const rangeLabel = `${format(dateRange.from, "MMM d, yyyy")} – ${format(dateRange.to, "MMM d, yyyy")}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Showing data for <span className="text-foreground font-medium">{rangeLabel}</span>
          </p>
        </div>
        <div className="sm:pt-1">
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      <SummaryCards profile={profile} trades={filteredTrades} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="h-5 w-5" />
            Equity Curve
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EquityCurve trades={filteredTrades} profile={profile} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crosshair className="h-5 w-5" />
            Open Positions ({openTrades.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <OpenPositions trades={openTrades} onCloseTrade={handleCloseTrade} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              Recent Winners
            </CardTitle>
          </CardHeader>
          <CardContent>
            <WinningTradesTable trades={filteredTrades} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-red-400" />
              Recent Losers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LosingTradesTable trades={filteredTrades} />
          </CardContent>
        </Card>
      </div>

      <CloseTradeDialog
        trade={closingTrade}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchData}
      />
    </div>
  );
}
