"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TradeForm } from "@/components/trade-form";
import { OpenPositions } from "@/components/open-positions";
import { CloseTradeDialog } from "@/components/close-trade-dialog";
import { PlusCircle, Crosshair } from "lucide-react";
import type { Trade } from "@/types/database";

export default function TradesPage() {
  const [openTrades, setOpenTrades] = useState<Trade[]>([]);
  const [closingTrade, setClosingTrade] = useState<Trade | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const supabase = createClient();

  const fetchTrades = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data } = await supabase
      .from("trades")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "open")
      .order("entry_date", { ascending: false });

    if (data) setOpenTrades(data as Trade[]);
  }, [supabase]);

  useEffect(() => {
    fetchTrades();

    const channel = supabase
      .channel("trades-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trades" },
        () => fetchTrades()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchTrades, supabase]);

  function handleCloseTrade(trade: Trade) {
    setClosingTrade(trade);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Trades</h1>
        <p className="text-muted-foreground mt-1">Add new trades and manage your open positions.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PlusCircle className="h-5 w-5" />
              New Trade
            </CardTitle>
          </CardHeader>
          <CardContent>
            {userId && <TradeForm userId={userId} onSuccess={fetchTrades} />}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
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
      </div>

      <CloseTradeDialog
        trade={closingTrade}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchTrades}
      />
    </div>
  );
}
