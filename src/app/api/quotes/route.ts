import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");

  if (!symbolsParam) {
    return NextResponse.json({ error: "symbols query parameter is required" }, { status: 400 });
  }

  const symbols = [...new Set(symbolsParam.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean))];

  if (symbols.length === 0) {
    return NextResponse.json({ error: "at least one symbol is required" }, { status: 400 });
  }

  const results: Record<string, number | null> = {};

  await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const res = await fetch(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`,
          { next: { revalidate: 0 } }
        );
        if (!res.ok) {
          results[symbol] = null;
          return;
        }
        const data = await res.json();
        const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
        results[symbol] = typeof price === "number" ? price : null;
      } catch {
        results[symbol] = null;
      }
    })
  );

  return NextResponse.json(results);
}
