"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatPercent, formatDate } from "@/lib/utils";
import type { Trade } from "@/types/database";

interface WinningTradesTableProps {
  trades: Trade[];
}

export function WinningTradesTable({ trades }: WinningTradesTableProps) {
  const winning = trades
    .filter((t) => t.status === "closed" && (t.pnl ?? 0) > 0)
    .sort((a, b) => new Date(b.exit_date!).getTime() - new Date(a.exit_date!).getTime())
    .slice(0, 10);

  if (winning.length === 0) {
    return (
      <div className="text-muted-foreground text-center py-6">
        No winning trades yet.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Symbol</TableHead>
          <TableHead>Side</TableHead>
          <TableHead>P&L</TableHead>
          <TableHead>P&L %</TableHead>
          <TableHead>Date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {winning.map((trade) => (
          <TableRow key={trade.id}>
            <TableCell className="font-medium">{trade.symbol}</TableCell>
            <TableCell>
              <Badge variant={trade.side === "long" ? "success" : "loss"}>
                {trade.side.toUpperCase()}
              </Badge>
            </TableCell>
            <TableCell className="text-emerald-400">
              +{formatCurrency(trade.pnl!)}
            </TableCell>
            <TableCell className="text-emerald-400">
              {formatPercent(trade.pnl_percent!)}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {formatDate(trade.exit_date!)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
