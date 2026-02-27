"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatPercent, formatDate } from "@/lib/utils";
import {
  History,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Search,
} from "lucide-react";
import type { Trade } from "@/types/database";

type SortField = "exit_date" | "pnl" | "pnl_percent" | "symbol";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 15;

export default function HistoryPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [search, setSearch] = useState("");
  const [sideFilter, setSideFilter] = useState<string>("all");
  const [resultFilter, setResultFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("exit_date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(0);
  const supabase = createClient();

  const fetchTrades = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("trades")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "closed")
      .order("exit_date", { ascending: false });

    if (data) setTrades(data as Trade[]);
  }, [supabase]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  const filtered = useMemo(() => {
    let result = [...trades];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.tags?.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    if (sideFilter !== "all") {
      result = result.filter((t) => t.side === sideFilter);
    }

    if (resultFilter === "win") {
      result = result.filter((t) => (t.pnl ?? 0) > 0);
    } else if (resultFilter === "loss") {
      result = result.filter((t) => (t.pnl ?? 0) < 0);
    }

    result.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "exit_date":
          cmp = new Date(a.exit_date!).getTime() - new Date(b.exit_date!).getTime();
          break;
        case "pnl":
          cmp = (a.pnl ?? 0) - (b.pnl ?? 0);
          break;
        case "pnl_percent":
          cmp = (a.pnl_percent ?? 0) - (b.pnl_percent ?? 0);
          break;
        case "symbol":
          cmp = a.symbol.localeCompare(b.symbol);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [trades, search, sideFilter, resultFilter, sortField, sortDir]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const totalPnl = filtered.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const winCount = filtered.filter((t) => (t.pnl ?? 0) > 0).length;

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
    setPage(0);
  }

  function SortButton({ field, children }: { field: SortField; children: React.ReactNode }) {
    return (
      <button
        className="flex items-center gap-1 hover:text-foreground transition-colors"
        onClick={() => toggleSort(field)}
      >
        {children}
        <ArrowUpDown className="h-3 w-3" />
      </button>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Trade History</h1>
        <p className="text-muted-foreground mt-1">
          Review all your closed trades. {filtered.length} trades | Net P&L:{" "}
          <span className={totalPnl >= 0 ? "text-emerald-400" : "text-red-400"}>
            {totalPnl >= 0 ? "+" : ""}{formatCurrency(totalPnl)}
          </span>{" "}
          | Wins: {winCount}/{filtered.length}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by symbol or tag..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <Select
              value={sideFilter}
              onValueChange={(v) => {
                setSideFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Side" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sides</SelectItem>
                <SelectItem value="long">Long</SelectItem>
                <SelectItem value="short">Short</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={resultFilter}
              onValueChange={(v) => {
                setResultFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Result" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Results</SelectItem>
                <SelectItem value="win">Winners</SelectItem>
                <SelectItem value="loss">Losers</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {paginated.length === 0 ? (
            <div className="text-muted-foreground text-center py-12">
              {trades.length === 0
                ? "No closed trades yet. Close a trade to see it here."
                : "No trades match your filters."}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <SortButton field="symbol">Symbol</SortButton>
                    </TableHead>
                    <TableHead>Side</TableHead>
                    <TableHead>Entry</TableHead>
                    <TableHead>Exit</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>
                      <SortButton field="pnl">P&L</SortButton>
                    </TableHead>
                    <TableHead>
                      <SortButton field="pnl_percent">P&L %</SortButton>
                    </TableHead>
                    <TableHead>Fees</TableHead>
                    <TableHead>
                      <SortButton field="exit_date">Closed</SortButton>
                    </TableHead>
                    <TableHead>Tags</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((trade) => (
                    <TableRow key={trade.id}>
                      <TableCell className="font-medium">{trade.symbol}</TableCell>
                      <TableCell>
                        <Badge variant={trade.side === "long" ? "success" : "loss"}>
                          {trade.side.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatCurrency(trade.entry_price)}</TableCell>
                      <TableCell>{formatCurrency(trade.exit_price!)}</TableCell>
                      <TableCell>{trade.quantity}</TableCell>
                      <TableCell
                        className={
                          (trade.pnl ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"
                        }
                      >
                        {(trade.pnl ?? 0) >= 0 ? "+" : ""}
                        {formatCurrency(trade.pnl ?? 0)}
                      </TableCell>
                      <TableCell
                        className={
                          (trade.pnl_percent ?? 0) >= 0
                            ? "text-emerald-400"
                            : "text-red-400"
                        }
                      >
                        {formatPercent(trade.pnl_percent ?? 0)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatCurrency(trade.fees)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(trade.exit_date!)}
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
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Page {page + 1} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(page - 1)}
                      disabled={page === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(page + 1)}
                      disabled={page >= totalPages - 1}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
