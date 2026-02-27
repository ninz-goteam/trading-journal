"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Trade } from "@/types/database";

interface CloseTradeDialogProps {
  trade: Trade | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CloseTradeDialog({
  trade,
  open,
  onOpenChange,
  onSuccess,
}: CloseTradeDialogProps) {
  const [exitPrice, setExitPrice] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  async function handleClose() {
    if (!trade || !exitPrice) return;
    setLoading(true);

    const exit = parseFloat(exitPrice);
    const rawPnl =
      trade.side === "long"
        ? (exit - trade.entry_price) * trade.quantity
        : (trade.entry_price - exit) * trade.quantity;
    const pnl = rawPnl - trade.fees;
    const pnlPercent = (pnl / (trade.entry_price * trade.quantity)) * 100;

    const { error } = await supabase
      .from("trades")
      .update({
        exit_price: exit,
        exit_date: new Date().toISOString(),
        status: "closed",
        pnl,
        pnl_percent: pnlPercent,
      })
      .eq("id", trade.id);

    if (!error) {
      // Update capital with P&L
      const { data: profile } = await supabase
        .from("profiles")
        .select("current_capital")
        .eq("id", trade.user_id)
        .single();

      if (profile) {
        await supabase
          .from("profiles")
          .update({ current_capital: profile.current_capital + pnl })
          .eq("id", trade.user_id);
      }

      setExitPrice("");
      onOpenChange(false);
      onSuccess();
    }

    setLoading(false);
  }

  if (!trade) return null;

  const previewPnl = exitPrice
    ? (() => {
        const exit = parseFloat(exitPrice);
        const raw =
          trade.side === "long"
            ? (exit - trade.entry_price) * trade.quantity
            : (trade.entry_price - exit) * trade.quantity;
        return raw - trade.fees;
      })()
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close Trade — {trade.symbol}</DialogTitle>
          <DialogDescription>
            {trade.side.toUpperCase()} {trade.quantity} @ {trade.entry_price}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Exit Price</Label>
            <Input
              type="number"
              step="any"
              placeholder="Enter exit price"
              value={exitPrice}
              onChange={(e) => setExitPrice(e.target.value)}
              autoFocus
            />
          </div>
          {previewPnl !== null && (
            <div
              className={`text-lg font-bold ${
                previewPnl >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              P&L: {previewPnl >= 0 ? "+" : ""}${previewPnl.toFixed(2)}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleClose} disabled={loading || !exitPrice}>
            {loading ? "Closing..." : "Close Trade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
