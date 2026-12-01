'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AccountingGate from '@/components/AccountingGate';

const quickActions = [
  { 
    title: "Import Bank Statement", 
    href: "/transactions/import", 
    icon: "📥", 
    color: "bg-blue-600",
    desc: "ANZ CSV → Auto classify"
  },
  { 
    title: "Redbark", 
    href: "/transactions/import#redbark", 
    icon: "🏦", 
    color: "bg-emerald-700",
    desc: "Bank feed address and signing secret"
  },
  { 
    title: "Invoices (AR)", 
    href: "/invoices", 
    icon: "🧾", 
    color: "bg-teal-700",
    desc: "Customer invoices & payments"
  },
  { 
    title: "Sales & Revenue", 
    href: "/transactions/sales", 
    icon: "💰", 
    color: "bg-green-600",
    desc: "Daily bar & bottle shop"
  },
  { 
    title: "Expenses & Purchases", 
    href: "/transactions/purchases", 
    icon: "📤", 
    color: "bg-orange-600",
    desc: "Suppliers & overheads"
  },
  { 
    title: "General Journal", 
    href: "/transactions/journal", 
    icon: "📝", 
    color: "bg-purple-600",
    desc: "Manual adjustments"
  },
  { 
    title: "Manage Bank Rules", 
    href: "/transactions/rules", 
    icon: "⚙️", 
    color: "bg-gray-700",
    desc: "Auto-coding rules"
  },
];

export default function TransactionsPage() {
  const [archiveCount, setArchiveCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/accounting/bank/feed', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setArchiveCount(Number(data.archiveCount) || 0);
      })
      .catch(() => {
        if (!cancelled) setArchiveCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AccountingGate section="Transactions">
    <div className="p-10">
      <div className="flex justify-between items-end mb-10">
        <div>
          <h1 className="text-4xl font-bold">📋 Transactions</h1>
          <p className="text-gray-600 mt-2">Wagga Wagga Hotel • Single Entity</p>
        </div>
        <div className="text-sm text-gray-500">
          Last import: 3 days ago • 371 transactions classified
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {quickActions.map((action, index) => (
          <Link
            key={index}
            href={action.href}
            className={`${action.color} text-white p-7 rounded-3xl hover:scale-105 transition-all duration-200 shadow-lg group h-full flex flex-col`}
          >
            <div className="text-5xl mb-5 group-hover:scale-110 transition-transform">
              {action.icon}
            </div>
            <h3 className="text-2xl font-semibold mb-2">{action.title}</h3>
            <p className="opacity-90 text-sm mt-auto">{action.desc}</p>
          </Link>
        ))}
      </div>

      <div id="feed-archive" className="mt-8 max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-semibold">Feed archive</h2>
        <p className="text-gray-600 mt-2">
          Live Redbark transactions through 30 September 2026 are stored in the archive file.
          They stay out of the journals and ledgers, so they are not lodged again on top of the September BAS.
        </p>
        <p className="mt-3 font-medium">
          {archiveCount == null
            ? 'Checking the archive…'
            : `${archiveCount.toLocaleString('en-AU')} transaction${archiveCount === 1 ? '' : 's'} in the archive.`}
        </p>
      </div>
    </div>
    </AccountingGate>
  );
}