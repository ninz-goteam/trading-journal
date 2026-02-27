"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TradeFormProps {
  userId: string;
  onSuccess: () => void;
}

export function TradeForm({ userId, onSuccess }: TradeFormProps) {
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState<"long" | "short">("long");
  const [entryPrice, setEntryPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [fees, setFees] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!symbol || !entryPrice || !quantity) return;

    setLoading(true);

    const { error } = await supabase.from("trades").insert({
      user_id: userId,
      symbol: symbol.toUpperCase(),
      side,
      entry_price: parseFloat(entryPrice),
      quantity: parseFloat(quantity),
      stop_loss: stopLoss ? parseFloat(stopLoss) : null,
      take_profit: takeProfit ? parseFloat(takeProfit) : null,
      fees: fees ? parseFloat(fees) : 0,
      notes: notes || null,
      tags: tags
        ? tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [],
      status: "open",
      entry_date: new Date().toISOString(),
      exit_price: null,
      exit_date: null,
      pnl: null,
      pnl_percent: null,
    });

    if (!error) {
      setSymbol("");
      setEntryPrice("");
      setQuantity("");
      setStopLoss("");
      setTakeProfit("");
      setFees("");
      setNotes("");
      setTags("");
      onSuccess();
    }

    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Symbol</Label>
          <Input
            placeholder="AAPL, EUR/USD..."
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Side</Label>
          <Select value={side} onValueChange={(v) => setSide(v as "long" | "short")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="long">Long</SelectItem>
              <SelectItem value="short">Short</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Entry Price</Label>
          <Input
            type="number"
            step="any"
            placeholder="0.00"
            value={entryPrice}
            onChange={(e) => setEntryPrice(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Quantity</Label>
          <Input
            type="number"
            step="any"
            placeholder="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Stop Loss</Label>
          <Input
            type="number"
            step="any"
            placeholder="Optional"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Take Profit</Label>
          <Input
            type="number"
            step="any"
            placeholder="Optional"
            value={takeProfit}
            onChange={(e) => setTakeProfit(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Fees ($)</Label>
          <Input
            type="number"
            step="0.01"
            placeholder="0.00"
            value={fees}
            onChange={(e) => setFees(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Tags (comma-separated)</Label>
          <Input
            placeholder="scalp, breakout..."
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea
          placeholder="Trade rationale, setup, etc."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Adding Trade..." : "Add Trade"}
      </Button>
    </form>
  );
}
