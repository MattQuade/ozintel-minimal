"use client";

import { useEffect, useState } from "react";

type InboxLine = {
  id: string;
  date: string;
  description: string;
  amount: number;
};

type InboxAccount = {
  accountName: string;
  count: number;
  bankAccountId: string;
  bankAccountName: string;
  ready: boolean;
  lines: InboxLine[];
};

type FeedStatus = {
  url: string;
  secretSet: boolean;
  secretHint: string;
  inboxCount: number;
  inboxAccounts: InboxAccount[];
  archiveCount: number;
  archiveThrough: string;
};

export default function BankFeedCard() {
  const [feed, setFeed] = useState<FeedStatus | null>(null);
  const [secret, setSecret] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/accounting/bank/feed", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (!data?.url) {
          setFailed(true);
          return;
        }
        setFeed({
          url: String(data.url),
          secretSet: Boolean(data.secretSet),
          secretHint: String(data.secretHint || ""),
          inboxCount: Number(data.inboxCount) || 0,
          inboxAccounts: Array.isArray(data.inboxAccounts) ? data.inboxAccounts : [],
          archiveCount: Number(data.archiveCount) || 0,
          archiveThrough: String(data.archiveThrough || "2026-09-30"),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveSecret = async () => {
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/accounting/bank/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "secret", signingSecret: secret }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || "Could not save the signing secret");
        return;
      }
      setFeed({
        url: String(data.url || feed?.url || ""),
        secretSet: true,
        secretHint: String(data.secretHint || ""),
        inboxCount: feed?.inboxCount || 0,
        inboxAccounts: feed?.inboxAccounts || [],
        archiveCount: feed?.archiveCount || 0,
        archiveThrough: feed?.archiveThrough || "2026-09-30",
      });
      setSecret("");
      setStatus("Signing secret saved. Redbark can send to this address.");
    } catch {
      setStatus("Could not save the signing secret");
    } finally {
      setBusy(false);
    }
  };

  const renewAddress = async () => {
    if (
      !window.confirm(
        "Create a new address? The current one will stop working, and Redbark will need the new address."
      )
    ) {
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/accounting/bank/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rotate" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setStatus(data.error || "Could not create a new address");
        return;
      }
      setFeed({
        url: String(data.url),
        secretSet: Boolean(data.secretSet),
        secretHint: String(data.secretHint || ""),
        inboxCount: feed?.inboxCount || 0,
        inboxAccounts: feed?.inboxAccounts || [],
        archiveCount: feed?.archiveCount || 0,
        archiveThrough: feed?.archiveThrough || "2026-09-30",
      });
      setStatus("New address ready. Paste it into Redbark.");
    } catch {
      setStatus("Could not create a new address");
    } finally {
      setBusy(false);
    }
  };

  const copyUrl = async () => {
    if (!feed?.url) return;
    try {
      await navigator.clipboard.writeText(feed.url);
      setStatus("Address copied.");
    } catch {
      setStatus(feed.url);
    }
  };

  return (
    <div id="redbark" className="mb-8 scroll-mt-8 rounded-3xl border border-gray-200 bg-white px-5 py-6 shadow-xl">
      <h2 className="text-xl font-semibold mb-2">Redbark bank feed</h2>
      <p className="text-gray-600 mb-4">
        Paste this address into Redbark as a webhook destination, then paste the
        signing secret Redbark shows you. Transactions stay in the test list
        below. They are not added to the import batch or the journal.
      </p>
      {feed?.url ? (
        <>
          <p className="break-all rounded-2xl bg-gray-50 px-4 py-3 text-sm font-mono">
            {feed.url}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyUrl}
              className="rounded-2xl border border-gray-300 px-4 py-2 text-sm font-semibold"
            >
              Copy address
            </button>
            <button
              type="button"
              onClick={renewAddress}
              disabled={busy}
              className="rounded-2xl border border-gray-300 px-4 py-2 text-sm font-semibold disabled:text-gray-400"
            >
              New address
            </button>
          </div>
          <label className="block text-sm font-medium mt-5 mb-2">
            Redbark signing secret
            {feed.secretSet
              ? ` (saved, ending ${feed.secretHint})`
              : ""}
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="password"
              value={secret}
              autoComplete="off"
              onChange={(event) => setSecret(event.target.value)}
              placeholder={feed.secretSet ? "Paste a new secret to replace it" : "Paste the signing secret"}
              className="w-full rounded-2xl border border-gray-300 px-4 py-3"
            />
            <button
              type="button"
              onClick={saveSecret}
              disabled={busy || secret.trim().length < 8}
              className="rounded-2xl bg-green-600 px-5 py-3 font-semibold text-white disabled:bg-gray-400"
            >
              {busy ? "Saving…" : "Save secret"}
            </button>
          </div>
        </>
      ) : (
        <p className="text-gray-500">
          {failed
            ? "The feed address could not be loaded."
            : "Loading the feed address…"}
        </p>
      )}
      {status && <p className="mt-4 text-sm font-medium">{status}</p>}
      <div id="feed-archive" className="mt-6 border-t border-gray-200 pt-4">
        <h3 className="font-semibold">Archive through 30 September 2026</h3>
        <p className="text-sm text-gray-600 mt-1">
          {feed
            ? `${feed.archiveCount} live feed transaction${feed.archiveCount === 1 ? "" : "s"} stored in the archive. `
            : ""}
          These are not posted to the journal, so they are not added on top of the September BAS.
        </p>
      </div>
      <div className="mt-6 border-t border-gray-200 pt-4">
        <h3 className="font-semibold">Test feed</h3>
        <p className="text-sm text-gray-600 mt-1 mb-3">
          {feed?.inboxCount
            ? `${feed.inboxCount} transaction${feed.inboxCount === 1 ? "" : "s"}, split by bank account. Nothing has been posted to the journal.`
            : "Waiting for Redbark. Nothing is posted to the journal from this list."}
        </p>
        {feed?.inboxAccounts?.map((account) => (
          <section key={account.accountName} className="mb-5">
            <h4 className="font-medium">{account.accountName}</h4>
            <p className="text-sm text-gray-600 mb-2">
              {account.lines.length < account.count
                ? `Showing the latest ${account.lines.length} of ${account.count}. `
                : `${account.count} transaction${account.count === 1 ? "" : "s"}. `}
              {account.ready
                ? `When you commit later, all ${account.count} go to ${account.bankAccountName} (${account.bankAccountId}).`
                : "This account is not in OzIntel yet, so these stay in this list."}
            </p>
            <ul className="max-h-64 overflow-auto text-sm">
              {account.lines.map((line) => (
                <li
                  key={line.id}
                  className="grid grid-cols-[6.5rem_1fr_auto] gap-3 border-b border-gray-100 py-2"
                >
                  <span>{line.date}</span>
                  <span className="text-gray-700">{line.description}</span>
                  <span className="text-right tabular-nums">
                    {Number(line.amount).toLocaleString("en-AU", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
