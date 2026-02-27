"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Trade } from "@/types/database";
import { X } from "lucide-react";

interface OpenPositionsProps {
  trades: Trade[];
  onCloseTrade: (trade: Trade) => void;
}

export function OpenPositions({ trades, onCloseTrade }: OpenPositionsProps) {
  if (trades.length === 0) {
    return (
      <div className="text-muted-foreground text-center py-8">
        No open positions. Add a trade to get started.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Symbol</TableHead>
          <TableHead>Side</TableHead>
          <TableHead>Entry Price</TableHead>
          <TableHead>Quantity</TableHead>
          <TableHead>SL / TP</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Tags</TableHead>
          <TableHead className="text-right">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {trades.map((trade) => (
          <TableRow key={trade.id}>
            <TableCell className="font-medium">{trade.symbol}</TableCell>
            <TableCell>
              <Badge variant={trade.side === "long" ? "success" : "loss"}>
                {trade.side.toUpperCase()}
              </Badge>
            </TableCell>
            <TableCell>{formatCurrency(trade.entry_price)}</TableCell>
            <TableCell>{trade.quantity}</TableCell>
            <TableCell className="text-muted-foreground">
              {trade.stop_loss ? formatCurrency(trade.stop_loss) : "—"} /{" "}
              {trade.take_profit ? formatCurrency(trade.take_profit) : "—"}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {formatDate(trade.entry_date)}
            </TableCell>
            <TableCell>
              <div className="flex gap-1 flex-wrap">
                {trade.tags?.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            </TableCell>
            <TableCell className="text-right">
              <Button
                size="sm"
                variant="destructive"
                onClick={() => onCloseTrade(trade)}
              >
                <X className="h-3 w-3 mr-1" />
                Close
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
