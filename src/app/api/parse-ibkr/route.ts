import { NextRequest, NextResponse } from "next/server";
import path from "path";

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

function parseIBKRText(rawText: string): ParsedTrade[] {
  // Normalise: collapse multiple spaces to one, split into lines, trim each
  const lines = rawText
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const buyData = new Map<string, Aggregate>();
  const sellData = new Map<string, Aggregate>();
  const firstBuyDate = new Map<string, string>();
  const lastSellDate = new Map<string, string>();

  /**
   * Matches the aggregated/parent order rows where the exchange column is "-".
   * e.g. "U14780589 ACTG 2024-05-06, 10:43:44 2024-05-08 - BUY 10 5.1600 -51.60 ..."
   *
   * Group 1 → symbol
   * Group 2 → YYYY-MM-DD date
   * Group 3 → BUY | SELL
   */
  const orderLineRe =
    /U\w+\s+(\w+)\s+(\d{4}-\d{2}-\d{2}),\s+\d{2}:\d{2}:\d{2}\s+\S+\s+-\s+(BUY|SELL)\s/;

  /**
   * "Total ACTG (Bought) 10 5.1600 -51.60 -0.35 0.00"
   * G1=symbol  G2=qty  G3=avgPrice  G4=proceeds  G5=comm
   */
  const totalBoughtRe =
    /Total\s+(\w+)\s+\(Bought\)\s+([\d.]+)\s+([\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/;

  /**
   * "Total ACTG (Sold) -10 4.7420 47.42 -0.35 0.00"
   * G1=symbol  G2=qty(neg)  G3=avgPrice  G4=proceeds  G5=comm
   */
  const totalSoldRe =
    /Total\s+(\w+)\s+\(Sold\)\s+(-[\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(-?[\d.]+)/;

  for (const line of lines) {
    // ── individual order rows (to harvest first/last dates) ──────────────────
    const om = line.match(orderLineRe);
    if (om) {
      const [, symbol, date, type] = om;
      if (type === "BUY") {
        if (!firstBuyDate.has(symbol)) firstBuyDate.set(symbol, date);
      } else {
        lastSellDate.set(symbol, date);
      }
      continue;
    }

    // ── Total (Bought) ───────────────────────────────────────────────────────
    const bm = line.match(totalBoughtRe);
    if (bm) {
      const [, symbol, qty, avgPrice, proceeds, comm] = bm;
      // Accumulate in case the symbol appears across multiple pages
      const existing = buyData.get(symbol);
      const newQty = parseFloat(qty);
      const newProceeds = parseFloat(proceeds);
      const newComm = parseFloat(comm);
      if (existing) {
        const totalQty = existing.qty + newQty;
        const totalProceeds = existing.proceeds + newProceeds;
        buyData.set(symbol, {
          qty: totalQty,
          avgPrice: Math.abs(totalProceeds) / totalQty,
          proceeds: totalProceeds,
          comm: existing.comm + newComm,
        });
      } else {
        buyData.set(symbol, {
          qty: newQty,
          avgPrice: parseFloat(avgPrice),
          proceeds: newProceeds,
          comm: newComm,
        });
      }
      continue;
    }

    // ── Total (Sold) ─────────────────────────────────────────────────────────
    const sm = line.match(totalSoldRe);
    if (sm) {
      const [, symbol, qty, avgPrice, proceeds, comm] = sm;
      const existing = sellData.get(symbol);
      const newQty = Math.abs(parseFloat(qty));
      const newProceeds = parseFloat(proceeds);
      const newComm = parseFloat(comm);
      if (existing) {
        const totalQty = existing.qty + newQty;
        const totalProceeds = existing.proceeds + newProceeds;
        sellData.set(symbol, {
          qty: totalQty,
          avgPrice: totalProceeds / totalQty,
          proceeds: totalProceeds,
          comm: existing.comm + newComm,
        });
      } else {
        sellData.set(symbol, {
          qty: newQty,
          avgPrice: parseFloat(avgPrice),
          proceeds: newProceeds,
          comm: newComm,
        });
      }
    }
  }

  const trades: ParsedTrade[] = [];

  for (const [symbol, buy] of buyData) {
    const sell = sellData.get(symbol);
    const entryDate = firstBuyDate.get(symbol);
    if (!entryDate) continue;

    const isClosed = !!sell && Math.abs(sell.qty - buy.qty) < 0.02;

    const totalFees = parseFloat(
      (Math.abs(buy.comm) + (sell ? Math.abs(sell.comm) : 0)).toFixed(2)
    );

    // Gross P&L = sell proceeds + buy proceeds (buy proceeds are negative)
    const grossPnl =
      sell !== undefined
        ? parseFloat((sell.proceeds + buy.proceeds).toFixed(2))
        : null;

    // Net P&L = gross − fees  (matches app formula: (exit−entry)×qty − fees)
    const netPnl =
      grossPnl !== null
        ? parseFloat((grossPnl - totalFees).toFixed(2))
        : null;

    const pnlPercent =
      netPnl !== null && buy.proceeds !== 0
        ? parseFloat(((netPnl / Math.abs(buy.proceeds)) * 100).toFixed(2))
        : null;

    const exitDate =
      isClosed ? (lastSellDate.get(symbol) ?? null) : null;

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
      return NextResponse.json({ error: "File must be a PDF." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // pdf-parse v2 uses a class-based API: new PDFParse({ data }) → .getText()
    // We import the CJS build directly so Next.js doesn't bundle it (serverExternalPackages)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PDFParse } = require("pdf-parse");

    // pdfjs-dist v5 requires an explicit worker path in Node.js — without this it
    // throws "Cannot find module './pdf.worker.mjs'" when running inside Next.js
    const workerSrc = path.join(
      process.cwd(),
      "node_modules/pdfjs-dist/build/pdf.worker.mjs"
    );
    PDFParse.setWorker(`file://${workerSrc}`);

    const parser = new PDFParse({ data: buffer });
    const textResult = await parser.getText();
    const rawText: string = textResult?.text ?? "";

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
          debug_lines: pdfData.text.split("\n").slice(0, 30),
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
