"use client";

import { useCallback, useEffect, useState } from "react";

interface Trade {
  id: string;
  type: "buy" | "sell";
  symbol: string;
  shares: number;
  price: number;
  fee: number;
  date: string;
  note: string | null;
}

interface Holding {
  symbol: string;
  netShares: number;
  totalCost: number;
  avgCost: number;
  currentPrice: number | null;
  marketValue: number | null;
  pnl: number | null;
  pnlPercent: number | null;
}

function computeHoldings(
  trades: Trade[],
  quotes: Record<string, number | null>
): Holding[] {
  const bySymbol: Record<
    string,
    { buyShares: number; sellShares: number; buyCost: number; sellProceeds: number }
  > = {};

  for (const t of trades) {
    if (!bySymbol[t.symbol]) {
      bySymbol[t.symbol] = { buyShares: 0, sellShares: 0, buyCost: 0, sellProceeds: 0 };
    }
    const s = bySymbol[t.symbol];
    if (t.type === "buy") {
      s.buyShares += t.shares;
      s.buyCost += t.shares * t.price + t.fee;
    } else {
      s.sellShares += t.shares;
      s.sellProceeds += t.shares * t.price - t.fee;
    }
  }

  const holdings: Holding[] = [];

  for (const [symbol, s] of Object.entries(bySymbol)) {
    const netShares = s.buyShares - s.sellShares;
    if (netShares <= 0) continue;

    const totalCost = s.buyCost - s.sellProceeds;
    const avgCost = totalCost / netShares;
    const currentPrice = quotes[symbol] ?? null;
    const marketValue = currentPrice !== null ? netShares * currentPrice : null;
    const pnl = marketValue !== null ? marketValue - totalCost : null;
    const pnlPercent =
      pnl !== null && totalCost !== 0 ? (pnl / totalCost) * 100 : null;

    holdings.push({
      symbol,
      netShares,
      totalCost,
      avgCost,
      currentPrice,
      marketValue,
      pnl,
      pnlPercent,
    });
  }

  holdings.sort((a, b) => a.symbol.localeCompare(b.symbol));
  return holdings;
}

export default function PositionsPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [quotes, setQuotes] = useState<Record<string, number | null>>({});
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<"buy" | "sell">("buy");
  const [formSymbol, setFormSymbol] = useState("");
  const [formShares, setFormShares] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formFee, setFormFee] = useState("");
  const [formDate, setFormDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [formNote, setFormNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Trade | null>(null);

  const fetchQuotes = useCallback(async (tradesList: Trade[]) => {
    const symbols = [...new Set(tradesList.map((t) => t.symbol))];
    if (symbols.length === 0) return;

    setQuotesLoading(true);
    try {
      const res = await fetch(`/api/quotes?symbols=${symbols.join(",")}`);
      if (res.ok) {
        setQuotes(await res.json());
      }
    } finally {
      setQuotesLoading(false);
    }
  }, []);

  const fetchTrades = useCallback(async () => {
    const res = await fetch("/api/trades");
    if (res.ok) {
      const data: Trade[] = await res.json();
      setTrades(data);
      fetchQuotes(data);
    }
  }, [fetchQuotes]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  function resetForm() {
    setFormType("buy");
    setFormSymbol("");
    setFormShares("");
    setFormPrice("");
    setFormFee("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormNote("");
    setShowForm(false);
    setEditingId(null);
  }

  function startEdit(t: Trade) {
    setEditingId(t.id);
    setFormType(t.type);
    setFormSymbol(t.symbol);
    setFormShares(String(t.shares));
    setFormPrice(String(t.price));
    setFormFee(String(t.fee));
    setFormDate(t.date.split("T")[0]);
    setFormNote(t.note || "");
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      type: formType,
      symbol: formSymbol,
      shares: parseFloat(formShares),
      price: parseFloat(formPrice),
      fee: parseFloat(formFee) || 0,
      date: formDate,
      note: formNote || undefined,
    };

    const res = editingId
      ? await fetch(`/api/trades/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/trades", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    if (res.ok) {
      resetForm();
      await fetchTrades();
    }
    setSubmitting(false);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/trades/${deleteTarget.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDeleteTarget(null);
      await fetchTrades();
    }
  }

  function formatCurrency(n: number) {
    return n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });
  }

  const holdings = computeHoldings(trades, quotes);

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
          Positions
        </h2>
        {!showForm && (
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:bg-zinc-700 dark:hover:bg-zinc-300 transition-colors"
          >
            Add Trade
          </button>
        )}
      </div>

      {/* Holdings Summary */}
      {holdings.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Holdings
            </h3>
            <button
              onClick={() => fetchQuotes(trades)}
              disabled={quotesLoading}
              className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              {quotesLoading ? "Refreshing..." : "Refresh Prices"}
            </button>
          </div>
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    Symbol
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    Shares
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    Avg Cost
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    Price
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    Mkt Value
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    P/L ($)
                  </th>
                  <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                    P/L (%)
                  </th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr
                    key={h.symbol}
                    className="border-b border-zinc-100 dark:border-zinc-800 last:border-0"
                  >
                    <td className="px-5 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {h.symbol}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                      {h.netShares % 1 === 0
                        ? h.netShares
                        : h.netShares.toFixed(4)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                      {formatCurrency(h.avgCost)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                      {h.currentPrice !== null
                        ? formatCurrency(h.currentPrice)
                        : "—"}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                      {h.marketValue !== null
                        ? formatCurrency(h.marketValue)
                        : "—"}
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono font-medium ${
                        h.pnl === null
                          ? "text-zinc-400"
                          : h.pnl >= 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {h.pnl !== null
                        ? `${h.pnl >= 0 ? "+" : ""}${formatCurrency(h.pnl)}`
                        : "—"}
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono font-medium ${
                        h.pnlPercent === null
                          ? "text-zinc-400"
                          : h.pnlPercent >= 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {h.pnlPercent !== null
                        ? `${h.pnlPercent >= 0 ? "+" : ""}${h.pnlPercent.toFixed(2)}%`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 mb-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Type
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormType("buy")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    formType === "buy"
                      ? "bg-blue-50 dark:bg-blue-950 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                      : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => setFormType("sell")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    formType === "sell"
                      ? "bg-orange-50 dark:bg-orange-950 border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300"
                      : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Sell
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Symbol
              </label>
              <input
                type="text"
                required
                value={formSymbol}
                onChange={(e) => setFormSymbol(e.target.value.toUpperCase())}
                placeholder="AAPL"
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Shares
              </label>
              <input
                type="number"
                step="any"
                min="0.0001"
                required
                value={formShares}
                onChange={(e) => setFormShares(e.target.value)}
                placeholder="10"
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Price per Share
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                placeholder="150.00"
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Fee
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formFee}
                onChange={(e) => setFormFee(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                placeholder="e.g. Earnings play"
                className="w-full px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
              />
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:bg-zinc-700 dark:hover:bg-zinc-300 transition-colors disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : editingId
                  ? "Update"
                  : "Save"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
        Trade Log
      </h3>

      {trades.length === 0 ? (
        <div className="text-center py-12 text-zinc-400 dark:text-zinc-500">
          No trades yet. Add your first buy or sell.
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Date
                </th>
                <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Type
                </th>
                <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Symbol
                </th>
                <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Shares
                </th>
                <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Price
                </th>
                <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Fee
                </th>
                <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Total
                </th>
                <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Note
                </th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr
                  key={t.id}
                  className="border-b border-zinc-100 dark:border-zinc-800 last:border-0"
                >
                  <td className="px-5 py-3 text-zinc-900 dark:text-zinc-100">
                    {new Date(t.date).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                        t.type === "buy"
                          ? "bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
                          : "bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300"
                      }`}
                    >
                      {t.type}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {t.symbol}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                    {t.shares}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                    {formatCurrency(t.price)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-zinc-500 dark:text-zinc-400">
                    {formatCurrency(t.fee)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                    {formatCurrency(t.shares * t.price + t.fee)}
                  </td>
                  <td className="px-5 py-3 text-zinc-500 dark:text-zinc-400">
                    {t.note || "—"}
                  </td>
                  <td className="px-5 py-3 text-right space-x-3">
                    <button
                      onClick={() => startEdit(t)}
                      className="text-xs text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteTarget(t)}
                      className="text-xs text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6 max-w-sm w-full mx-4 shadow-lg">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
              Delete trade?
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-5">
              This will permanently delete the{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {deleteTarget.shares} {deleteTarget.symbol}
              </span>{" "}
              {deleteTarget.type} from{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {new Date(deleteTarget.date).toLocaleDateString()}
              </span>
              .
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
