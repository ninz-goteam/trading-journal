"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { Trade, Profile } from "@/types/database";

interface EquityCurveProps {
  trades: Trade[];
  profile: Profile | null;
}

export function EquityCurve({ trades, profile }: EquityCurveProps) {
  const closedTrades = trades
    .filter((t) => t.status === "closed" && t.exit_date)
    .sort((a, b) => new Date(a.exit_date!).getTime() - new Date(b.exit_date!).getTime());

  if (closedTrades.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No closed trades yet. Close a trade to see your equity curve.
      </div>
    );
  }

  const initialCapital = profile?.initial_capital ?? 0;
  let cumulative = initialCapital;

  const data = [
    {
      date: "Start",
      equity: initialCapital,
    },
    ...closedTrades.map((trade) => {
      cumulative += trade.pnl ?? 0;
      return {
        date: new Date(trade.exit_date!).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        equity: cumulative,
      };
    }),
  ];

  const isPositive = cumulative >= initialCapital;

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor={isPositive ? "#34d399" : "#f87171"}
              stopOpacity={0.3}
            />
            <stop
              offset="95%"
              stopColor={isPositive ? "#34d399" : "#f87171"}
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 47% 16%)" />
        <XAxis dataKey="date" stroke="hsl(215 20% 55%)" fontSize={12} />
        <YAxis stroke="hsl(215 20% 55%)" fontSize={12} />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(222 47% 8%)",
            border: "1px solid hsl(222 47% 16%)",
            borderRadius: "8px",
          }}
          formatter={(value: number) => [`$${value.toFixed(2)}`, "Equity"]}
        />
        <Area
          type="monotone"
          dataKey="equity"
          stroke={isPositive ? "#34d399" : "#f87171"}
          strokeWidth={2}
          fill="url(#equityGrad)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
