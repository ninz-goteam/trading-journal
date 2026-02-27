"use client";

import { useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Download,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { ParsedTrade } from "@/app/api/parse-ibkr/route";

type ImportStep = "upload" | "preview" | "done";
type RowState = "pending" | "importing" | "success" | "error";

interface TradeRow extends ParsedTrade {
  id: string;
  selected: boolean;
  rowState: RowState;
  errorMsg?: string;
}

export default function ImportPage() {
  const [step, setStep] = useState<ImportStep>("upload");
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [rows, setRows] = useState<TradeRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState({ success: 0, failed: 0 });
  const [showAll, setShowAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  async function parsePDF(file: File) {
    setParsing(true);
    setParseError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/parse-ibkr", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        setParseError(json.error ?? "Failed to parse PDF.");
        setParsing(false);
        return;
      }

      const trades: ParsedTrade[] = json.trades;
      setRows(
        trades.map((t, i) => ({
          ...t,
          id: `${t.symbol}-${i}`,
          selected: true,
          rowState: "pending",
        }))
      );
      setStep("preview");
    } catch {
      setParseError("Network error — could not reach the parsing service.");
    } finally {
      setParsing(false);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.type !== "application/pdf") {
      setParseError("Please upload a PDF file.");
      return;
    }
    parsePDF(file);
  }

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  }, []);

  function toggleRow(id: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  }

  function toggleAll(checked: boolean) {
    setRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  }

  async function handleImport() {
    const selected = rows.filter((r) => r.selected);
    if (selected.length === 0) return;

    setImporting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setImporting(false);
      return;
    }

    let success = 0;
    let failed = 0;

    for (const row of selected) {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, rowState: "importing" } : r))
      );

      const { error } = await supabase.from("trades").insert({
        user_id: user.id,
        symbol: row.symbol,
        side: row.side,
        entry_price: row.entry_price,
        exit_price: row.exit_price,
        quantity: row.quantity,
        stop_loss: null,
        take_profit: null,
        fees: row.fees,
        gross_pnl: row.gross_pnl,
        pnl: row.pnl,
        pnl_percent: row.pnl_percent,
        status: row.status,
        entry_date: row.entry_date,
        exit_date: row.exit_date,
        notes: row.notes,
        tags: row.tags,
        broker: row.broker,
      });

      if (error) {
        failed++;
        setRows((prev) =>
          prev.map((r) =>
            r.id === row.id
              ? { ...r, rowState: "error", errorMsg: error.message }
              : r
          )
        );
      } else {
        success++;
        setRows((prev) =>
          prev.map((r) =>
            r.id === row.id ? { ...r, rowState: "success" } : r
          )
        );
      }
    }

    setImportSummary({ success, failed });
    setStep("done");
    setImporting(false);
  }

  const selectedCount = rows.filter((r) => r.selected).length;
  const allSelected = rows.length > 0 && rows.every((r) => r.selected);
  const displayedRows = showAll ? rows : rows.slice(0, 15);
  const closedRows = rows.filter((r) => r.status === "closed");
  const openRows = rows.filter((r) => r.status === "open");
  const totalPnl = closedRows.reduce((s, r) => s + (r.pnl ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Import Trades</h1>
        <p className="text-muted-foreground mt-1">
          Import your trade history from an Interactive Brokers Trade Confirmation Report PDF.
        </p>
      </div>

      {/* Step 1 — Upload */}
      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload IBKR PDF
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed py-16 transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/30"
              }`}
            >
              {parsing ? (
                <>
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Parsing PDF…</p>
                </>
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                    <FileText className="h-7 w-7 text-primary" />
                  </div>
                  <div className="text-center">
                    <p className="font-medium">Drop your PDF here, or click to browse</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      IBKR Trade Confirmation Report (Jan–Dec 2025)
                    </p>
                  </div>
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />

            {parseError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {parseError}
              </div>
            )}

            <div className="rounded-lg border bg-muted/30 p-4 text-sm space-y-1.5 text-muted-foreground">
              <p className="font-medium text-foreground">Supported format</p>
              <p>• Interactive Brokers — Trade Confirmation Report (Stocks)</p>
              <p>• Each round-trip per symbol becomes one trade record</p>
              <p>• Open positions (no exits) are imported as open trades</p>
              <p>• P&amp;L is calculated net of all IBKR commissions</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2 — Preview */}
      {step === "preview" && (
        <div className="space-y-4">
          {/* Summary bar */}
          <div className="grid gap-4 sm:grid-cols-4">
            {[
              { label: "Total Trades Found", value: rows.length.toString(), color: "text-primary" },
              { label: "Closed", value: closedRows.length.toString(), color: "text-foreground" },
              { label: "Open", value: openRows.length.toString(), color: "text-amber-500" },
              {
                label: "Net P&L (closed)",
                value: `${totalPnl >= 0 ? "+" : ""}${formatCurrency(totalPnl)}`,
                color: totalPnl >= 0 ? "text-emerald-400" : "text-red-400",
              },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="pt-4">
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Preview — {selectedCount} of {rows.length} selected
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setStep("upload"); setRows([]); setParseError(null); }}
                  >
                    Upload Different File
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleImport}
                    disabled={importing || selectedCount === 0}
                  >
                    {importing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Importing…
                      </>
                    ) : (
                      `Import ${selectedCount} Trade${selectedCount !== 1 ? "s" : ""}`
                    )}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="px-4 py-3 text-left">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => toggleAll(e.target.checked)}
                          className="rounded"
                        />
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Symbol</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Broker</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Qty</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Avg Entry</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Avg Exit</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Entry Date</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Exit Date</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Fees</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Gross P&L</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Net P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedRows.map((row) => (
                      <tr
                        key={row.id}
                        className={`border-b transition-colors ${
                          row.selected ? "bg-background" : "bg-muted/20 opacity-50"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={() => toggleRow(row.id)}
                            className="rounded"
                          />
                        </td>
                        <td className="px-4 py-3 font-semibold">{row.symbol}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{row.broker}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={row.status === "closed" ? "secondary" : "outline"}
                            className={row.status === "open" ? "border-amber-500 text-amber-500" : ""}
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{row.quantity}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          ${row.entry_price.toFixed(4)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                          {row.exit_price ? `$${row.exit_price.toFixed(4)}` : "—"}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {row.entry_date.slice(0, 10)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {row.exit_date ? row.exit_date.slice(0, 10) : "—"}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                          ${row.fees.toFixed(2)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right tabular-nums ${
                            row.gross_pnl === null
                              ? "text-muted-foreground"
                              : row.gross_pnl >= 0
                              ? "text-emerald-400/70"
                              : "text-red-400/70"
                          }`}
                        >
                          {row.gross_pnl === null
                            ? "—"
                            : `${row.gross_pnl >= 0 ? "+" : ""}${formatCurrency(row.gross_pnl)}`}
                        </td>
                        <td
                          className={`px-4 py-3 text-right tabular-nums font-medium ${
                            row.pnl === null
                              ? "text-muted-foreground"
                              : row.pnl >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {row.pnl === null
                            ? "—"
                            : `${row.pnl >= 0 ? "+" : ""}${formatCurrency(row.pnl)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rows.length > 15 && (
                <div className="flex justify-center border-t py-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAll((v) => !v)}
                    className="gap-1.5 text-muted-foreground"
                  >
                    {showAll ? (
                      <>
                        <ChevronUp className="h-4 w-4" /> Show less
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" /> Show all {rows.length} trades
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 3 — Done */}
      {step === "done" && (
        <Card>
          <CardContent className="py-10 flex flex-col items-center gap-4 text-center">
            {importSummary.failed === 0 ? (
              <CheckCircle2 className="h-14 w-14 text-emerald-400" />
            ) : importSummary.success === 0 ? (
              <XCircle className="h-14 w-14 text-red-400" />
            ) : (
              <AlertCircle className="h-14 w-14 text-amber-400" />
            )}
            <div>
              <p className="text-2xl font-bold">
                {importSummary.failed === 0 ? "Import Complete!" : "Import Finished"}
              </p>
              <p className="mt-1 text-muted-foreground">
                {importSummary.success} trade{importSummary.success !== 1 ? "s" : ""} imported
                successfully
                {importSummary.failed > 0 && `, ${importSummary.failed} failed`}.
              </p>
            </div>

            {/* Result rows */}
            {importSummary.failed > 0 && (
              <div className="w-full max-w-lg rounded-lg border text-sm overflow-hidden">
                {rows
                  .filter((r) => r.rowState === "error")
                  .map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 border-b px-4 py-2.5 last:border-0 text-red-400"
                    >
                      <XCircle className="h-4 w-4 shrink-0" />
                      <span className="font-semibold">{r.symbol}</span>
                      <span className="text-xs text-muted-foreground">{r.errorMsg}</span>
                    </div>
                  ))}
              </div>
            )}

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => { setStep("upload"); setRows([]); setParseError(null); }}
              >
                Import Another File
              </Button>
              <Button asChild>
                <a href="/dashboard">Go to Dashboard</a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
