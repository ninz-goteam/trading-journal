import { NextRequest, NextResponse } from "next/server";

export interface ParsedTrade {
  symbol: string;
  side: "long" | "short";
  entry_price: number;
  exit_price: number | null;
  quantity: number;
  fees: number;
  gross_pnl: number | null;
  pnl: number | null;
  pnl_percent: number | null;
  status: "open" | "closed";
  entry_date: string;
  exit_date: string | null;
  notes: string;
  tags: string[];
  broker: string;
}

interface Aggregate {
  qty: number;
  avgPrice: number;
  proceeds: number;
  comm: number;
}

/**
 * pdf-parse v1 outputs every table cell on its own line.
 * Layout around an order row (relative to the exchange "-" line at index i):
 *   i-3 → symbol
 *   i-2 → trade date/time  e.g. "2025-03-28, 09:58:03"
 *   i-1 → settle date
 *   i   → exchange  ("-" = parent/aggregate row, others = individual fills)
 *   i+1 → type  ("BUY" | "SELL")
 *
 * Total aggregate rows look like:
 *   "Total SYMBOL (Bought)"   or   "Total SYMBOL (Sold)"
 *   [qty]
 *   [avgPrice]
 *   [proceeds]
 *   [comm]
 *   [fee]
 */
function parseIBKRText(rawText: string): ParsedTrade[] {
  // Trim each line; drop blanks
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const buyData = new Map<string, Aggregate>();
  const sellData = new Map<string, Aggregate>();
  const firstBuyDate = new Map<string, string>();
  const lastSellDate = new Map<string, string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // ── Total SYMBOL (Bought) ─────────────────────────────────────────────
    const bm = line.match(/^Total\s+(\w+)\s+\(Bought\)$/);
    if (bm && i + 4 < lines.length) {
      const symbol = bm[1];
      const qty = parseFloat(lines[i + 1]);
      const avgPrice = parseFloat(lines[i + 2]);
      const proceeds = parseFloat(lines[i + 3]);
      const comm = parseFloat(lines[i + 4]);

      if (!isNaN(qty) && !isNaN(avgPrice)) {
        const ex = buyData.get(symbol);
        if (ex) {
          const tq = ex.qty + qty;
          const tp = ex.proceeds + proceeds;
          buyData.set(symbol, {
            qty: tq,
            avgPrice: Math.abs(tp) / tq,
            proceeds: tp,
            comm: ex.comm + comm,
          });
        } else {
          buyData.set(symbol, { qty, avgPrice, proceeds, comm });
        }
      }
      continue;
    }

    // ── Total SYMBOL (Sold) ───────────────────────────────────────────────
    const sm = line.match(/^Total\s+(\w+)\s+\(Sold\)$/);
    if (sm && i + 4 < lines.length) {
      const symbol = sm[1];
      const qty = Math.abs(parseFloat(lines[i + 1]));
      const avgPrice = parseFloat(lines[i + 2]);
      const proceeds = parseFloat(lines[i + 3]);
      const comm = parseFloat(lines[i + 4]);

      if (!isNaN(qty) && !isNaN(avgPrice)) {
        const ex = sellData.get(symbol);
        if (ex) {
          const tq = ex.qty + qty;
          const tp = ex.proceeds + proceeds;
          sellData.set(symbol, {
            qty: tq,
            avgPrice: tp / tq,
            proceeds: tp,
            comm: ex.comm + comm,
          });
        } else {
          sellData.set(symbol, { qty, avgPrice, proceeds, comm });
        }
      }
      continue;
    }

    // ── Individual parent order rows (exchange = "-") → harvest dates ─────
    // Only look at "-" rows so we get the aggregated order, not individual fills
    if (line === "-" && i >= 3 && i + 1 < lines.length) {
      const type = lines[i + 1];
      if (type === "BUY" || type === "SELL") {
        const symbol = lines[i - 3];
        const dateMatch = lines[i - 2].match(/^(\d{4}-\d{2}-\d{2}),/);
        // Guard: symbol must start with an uppercase letter
        if (dateMatch && symbol && /^[A-Z]/.test(symbol)) {
          const date = dateMatch[1];
          if (type === "BUY") {
            if (!firstBuyDate.has(symbol)) firstBuyDate.set(symbol, date);
          } else {
            lastSellDate.set(symbol, date);
          }
        }
      }
    }
  }

  const trades: ParsedTrade[] = [];

  for (const [symbol, buy] of Array.from(buyData)) {
    const sell = sellData.get(symbol);
    const entryDate = firstBuyDate.get(symbol);
    if (!entryDate) continue;

    const isClosed = !!sell && Math.abs(sell.qty - buy.qty) < 0.02;

    const totalFees = parseFloat(
      (Math.abs(buy.comm) + (sell ? Math.abs(sell.comm) : 0)).toFixed(2)
    );

    const grossPnl =
      sell !== undefined
        ? parseFloat((sell.proceeds + buy.proceeds).toFixed(2))
        : null;

    const netPnl =
      grossPnl !== null
        ? parseFloat((grossPnl - totalFees).toFixed(2))
        : null;

    const pnlPercent =
      netPnl !== null && buy.proceeds !== 0
        ? parseFloat(((netPnl / Math.abs(buy.proceeds)) * 100).toFixed(2))
        : null;

    const exitDate = isClosed ? (lastSellDate.get(symbol) ?? null) : null;

    trades.push({
      symbol,
      side: "long",
      entry_price: parseFloat(buy.avgPrice.toFixed(6)),
      exit_price: sell ? parseFloat(sell.avgPrice.toFixed(6)) : null,
      quantity: parseFloat(buy.qty.toFixed(4)),
      fees: totalFees,
      gross_pnl: grossPnl,
      pnl: netPnl,
      pnl_percent: pnlPercent,
      status: isClosed ? "closed" : "open",
      entry_date: `${entryDate}T09:30:00`,
      exit_date: exitDate ? `${exitDate}T16:00:00` : null,
      notes: "Imported from IBKR Trade Confirmation Report",
      tags: ["ibkr", "imported"],
      broker: "IBKR",
    });
  }

  return trades.sort((a, b) => a.entry_date.localeCompare(b.entry_date));
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "File must be a PDF." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // pdf-parse v1 — simple functional API, no worker needed (uses pdfjs-dist v2 inline)
    // serverExternalPackages prevents Next.js from bundling it, avoiding the
    // !module.parent test-file issue in pdf-parse's index.js
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse/lib/pdf-parse.js");
    const pdfData = await pdfParse(buffer);
    const rawText: string = pdfData?.text ?? "";

    if (!rawText) {
      return NextResponse.json(
        { error: "Could not extract text from the PDF." },
        { status: 422 }
      );
    }

    const trades = parseIBKRText(rawText);

    if (trades.length === 0) {
      return NextResponse.json(
        {
          error:
            "No trades found. Please ensure this is an IBKR Trade Confirmation Report (Stocks section).",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ trades, count: trades.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[parse-ibkr] error:", message);
    return NextResponse.json(
      { error: `PDF parsing failed: ${message}` },
      { status: 500 }
    );
  }
}
