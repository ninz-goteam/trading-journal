"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { DollarSign, Target, TrendingUp, BarChart3, ArrowUpCircle, ArrowDownCircle, Sigma } from "lucide-react";
import type { Trade, Profile } from "@/types/database";

interface SummaryCardsProps {
  profile: Profile | null;
  trades: Trade[];
}

export function SummaryCards({ profile, trades }: SummaryCardsProps) {
  const closedTrades = trades.filter((t) => t.status === "closed");
  const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const winningTrades = closedTrades.filter((t) => (t.pnl ?? 0) > 0);
  const losingTrades = closedTrades.filter((t) => (t.pnl ?? 0) < 0);

  const winRate =
    closedTrades.length > 0
      ? winningTrades.length / closedTrades.length
      : 0;

  const avgWin =
    winningTrades.length > 0
      ? winningTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / winningTrades.length
      : 0;

  const avgLoss =
    losingTrades.length > 0
      ? losingTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / losingTrades.length
      : 0;

  // Expectancy = (Win Rate × Avg Win) + (Loss Rate × Avg Loss)
  const expectancy =
    closedTrades.length > 0
      ? winRate * avgWin + (1 - winRate) * avgLoss
      : 0;

  const topCards = [
    {
      title: "Current Capital",
      value: formatCurrency(profile?.current_capital ?? 0),
      icon: DollarSign,
      color: "text-primary",
    },
    {
      title: "Total P&L",
      value: `${totalPnl >= 0 ? "+" : ""}${formatCurrency(totalPnl)}`,
      icon: TrendingUp,
      color: totalPnl >= 0 ? "text-emerald-400" : "text-red-400",
    },
    {
      title: "Win Rate",
      value: formatPercent(winRate * 100),
      icon: Target,
      color: winRate >= 0.5 ? "text-emerald-400" : "text-red-400",
    },
    {
      title: "Total Trades",
      value: trades.length.toString(),
      icon: BarChart3,
      color: "text-primary",
    },
  ];

  const bottomCards = [
    {
      title: "Average Win",
      value: avgWin > 0 ? `+${formatCurrency(avgWin)}` : winningTrades.length === 0 ? "—" : formatCurrency(avgWin),
      icon: ArrowUpCircle,
      color: "text-emerald-400",
    },
    {
      title: "Average Loss",
      value: avgLoss < 0 ? formatCurrency(avgLoss) : losingTrades.length === 0 ? "—" : formatCurrency(avgLoss),
      icon: ArrowDownCircle,
      color: "text-red-400",
    },
    {
      title: "Expectancy",
      value: closedTrades.length === 0 ? "—" : `${expectancy >= 0 ? "+" : ""}${formatCurrency(expectancy)}`,
      icon: Sigma,
      color: expectancy >= 0 ? "text-emerald-400" : "text-red-400",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {topCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {bottomCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
              {card.title === "Expectancy" && closedTrades.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Per trade, based on {closedTrades.length} closed trade{closedTrades.length !== 1 ? "s" : ""}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
