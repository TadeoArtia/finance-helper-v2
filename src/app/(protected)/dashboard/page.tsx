"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface Transfer {
  id: string;
  type: "deposit" | "withdrawal";
  amount: number;
  date: string;
  note: string | null;
}

export default function DashboardPage() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);

  const fetchTransfers = useCallback(async () => {
    const res = await fetch("/api/transfers");
    if (res.ok) {
      setTransfers(await res.json());
    }
  }, []);

  useEffect(() => {
    fetchTransfers();
  }, [fetchTransfers]);

  const totalDeposited = transfers
    .filter((t) => t.type === "deposit")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalWithdrawn = transfers
    .filter((t) => t.type === "withdrawal")
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalDeposited - totalWithdrawn;

  function formatCurrency(n: number) {
    return n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });
  }

  const recentTransfers = transfers.slice(0, 5);

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mb-6">
        Dashboard
      </h2>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Total Deposited
          </p>
          <p className="text-2xl font-semibold text-green-600 dark:text-green-400 mt-1">
            {formatCurrency(totalDeposited)}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Total Withdrawn
          </p>
          <p className="text-2xl font-semibold text-red-600 dark:text-red-400 mt-1">
            {formatCurrency(totalWithdrawn)}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Net Balance
          </p>
          <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
            {formatCurrency(netBalance)}
          </p>
        </div>
      </div>

      {/* Recent Transfers */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Recent Transfers
        </h3>
        <Link
          href="/transfers"
          className="text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
        >
          View all
        </Link>
      </div>

      {recentTransfers.length === 0 ? (
        <div className="text-center py-12 text-zinc-400 dark:text-zinc-500">
          No transfers yet.{" "}
          <Link href="/transfers" className="underline hover:text-zinc-600 dark:hover:text-zinc-300">
            Add your first transfer
          </Link>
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
                <th className="text-right px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Amount
                </th>
                <th className="text-left px-5 py-3 font-medium text-zinc-500 dark:text-zinc-400">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {recentTransfers.map((t) => (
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
                        t.type === "deposit"
                          ? "bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300"
                          : "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300"
                      }`}
                    >
                      {t.type}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-zinc-900 dark:text-zinc-100">
                    {formatCurrency(t.amount)}
                  </td>
                  <td className="px-5 py-3 text-zinc-500 dark:text-zinc-400">
                    {t.note || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
