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

interface CapitalFormProps {
  userId: string;
  currentCapital: number;
  onSuccess: () => void;
}

export function CapitalForm({ userId, currentCapital, onSuccess }: CapitalFormProps) {
  const [type, setType] = useState<"deposit" | "withdrawal">("deposit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;

    setLoading(true);
    const numAmount = parseFloat(amount);

    const { error: txError } = await supabase
      .from("capital_transactions")
      .insert({
        user_id: userId,
        type,
        amount: numAmount,
        note: note || null,
      });

    if (txError) {
      setLoading(false);
      return;
    }

    const newCapital =
      type === "deposit"
        ? currentCapital + numAmount
        : currentCapital - numAmount;

    await supabase
      .from("profiles")
      .update({
        current_capital: newCapital,
        ...(currentCapital === 0 && type === "deposit"
          ? { initial_capital: numAmount }
          : {}),
      })
      .eq("id", userId);

    setAmount("");
    setNote("");
    setLoading(false);
    onSuccess();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={type} onValueChange={(v) => setType(v as "deposit" | "withdrawal")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="deposit">Deposit</SelectItem>
              <SelectItem value="withdrawal">Withdrawal</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Amount ($)</Label>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Note (optional)</Label>
        <Textarea
          placeholder="Reason for deposit/withdrawal..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
        />
      </div>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Processing..." : type === "deposit" ? "Deposit Funds" : "Withdraw Funds"}
      </Button>
    </form>
  );
}
