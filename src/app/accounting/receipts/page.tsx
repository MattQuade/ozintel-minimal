'use client';

import { useCallback, useEffect, useState } from 'react';
import AccountingGate from '@/components/AccountingGate';
import ReceiptCropEditor from '@/components/ReceiptCropEditor';
import {
  exportCroppedJpegFromSrc,
  FULL_CROP,
  type CropRectNorm,
} from '@/lib/client/cropImage';
import { prepareReceiptFile } from '@/lib/client/compressReceiptImage';
import { receiptMatchesSearch } from '@/lib/client/receiptSearch';
import {
  receiptArchiveFolderId,
  receiptArchiveFolders,
  receiptStaysLive,
} from '@/lib/accounting/receiptOrder';
import { sydneyTodayIso } from '@/lib/cashbookSandbox/sydneyDate';

type ReceiptDocketView = {
  vendor?: string;
  date?: string;
  invoiceReceiptId?: string;
  abn?: string;
  subtotal?: number | null;
  tax?: number | null;
  total?: number | null;
  amountPaid?: number | null;
  paymentMethod?: string;
  lineItems?: Array<{
    description: string;
    quantity?: number | null;
    unitPrice?: number | null;
    amount?: number | null;
  }>;
};

type ReceiptRow = {
  id: string;
  caption?: string;
  captionAlias?: string;
  captionAmount?: number;
  uploadedAt: string;
  originalFilename: string;
  mimeType: string;
  linked: boolean;
  ledgerEntryIds: string[];
  url: string;
  ledgerNo?: number;
  docket?: ReceiptDocketView | null;
};

function formatWhen(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  return new Date(t).toLocaleString('en-AU', {
    timeZone: 'Australia/Sydney',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatAmount(amount?: number) {
  if (amount == null || !Number.isFinite(amount)) return '';
  return amount.toLocaleString('en-AU', {
    style: 'currency',
    currency: 'AUD',
  });
}

function ReceiptsLedger() {
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'inbox' | 'linked'>('all');
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<ReceiptRow | null>(null);
  const [crop, setCrop] = useState<CropRectNorm>(FULL_CROP);
  const [cropSaving, setCropSaving] = useState(false);
  const [cropError, setCropError] = useState('');
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dateDraft, setDateDraft] = useState('');
  const [amountDraft, setAmountDraft] = useState('');
  const [dateSaving, setDateSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ledger/receipts?all=1', {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load receipts');
      }
      setReceipts(Array.isArray(data.receipts) ? data.receipts : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load receipts');
      setReceipts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const deleteReceipt = async (r: ReceiptRow) => {
    const label =
      r.caption ||
      (r.captionAlias && r.captionAmount != null
        ? `${r.captionAlias} ${r.captionAmount}`
        : r.originalFilename || 'this receipt');
    if (!window.confirm(`Delete receipt "${label}"? This cannot be undone.`)) {
      return;
    }
    setDeletingId(r.id);
    setError('');
    try {
      const res = await fetch(
        `/api/ledger/receipts/${encodeURIComponent(r.id)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          cache: 'no-store',
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Delete failed');
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  const openRecrop = (r: ReceiptRow) => {
    if (!(r.mimeType || '').startsWith('image/')) {
      setError('Only image receipts can be re-cropped (not PDFs).');
      return;
    }
    setCrop(FULL_CROP);
    setCropError('');
    setCropTarget(r);
  };

  const saveRecrop = async () => {
    if (!cropTarget) return;
    setCropSaving(true);
    setCropError('');
    try {
      const src = `${cropTarget.url}${cropTarget.url.includes('?') ? '&' : '?'}crop=${Date.now()}`;
      const cropped = await exportCroppedJpegFromSrc({
        src,
        crop,
        fileName: cropTarget.originalFilename || 'receipt',
      });
      const prepared = await prepareReceiptFile(cropped);
      const form = new FormData();
      form.append('file', prepared);
      const res = await fetch(
        `/api/ledger/receipts/${encodeURIComponent(cropTarget.id)}`,
        {
          method: 'PUT',
          body: form,
          credentials: 'include',
          cache: 'no-store',
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save crop');
      }
      const updated = data.receipt as ReceiptRow;
      setReceipts((prev) =>
        prev.map((r) =>
          r.id === cropTarget.id
            ? {
                ...r,
                ...updated,
                url: updated.url || `${r.url.split('?')[0]}?v=${Date.now()}`,
              }
            : r
        )
      );
      setCropTarget(null);
    } catch (err) {
      setCropError(err instanceof Error ? err.message : 'Failed to save crop');
    } finally {
      setCropSaving(false);
    }
  };

  const receiptAmount = (r: ReceiptRow) =>
    r.captionAmount ?? r.docket?.total ?? r.docket?.amountPaid ?? null;

  const saveEdit = async (r: ReceiptRow) => {
    setDateSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/ledger/receipts/${encodeURIComponent(r.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateDraft, amount: amountDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save the receipt');
      }
      setEditingId(null);
      setDateDraft('');
      setAmountDraft('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the receipt');
    } finally {
      setDateSaving(false);
    }
  };

  const queryActive = query.trim().length > 0;
  const today = sydneyTodayIso();
  const folders = receiptArchiveFolders(
    receipts.map((r) => r.docket?.date),
    today
  );
  const open = folders.find((folder) => folder.id === openFolder) || null;
  const inFolder = open
    ? receipts.filter(
        (r) =>
          !receiptStaysLive(r.docket?.date, today) &&
          receiptArchiveFolderId(r.docket?.date) === open.id
      )
    : receipts.filter((r) => receiptStaysLive(r.docket?.date, today));
  const visible = inFolder.filter((r) => {
    if (filter === 'inbox' && r.linked) return false;
    if (filter === 'linked' && !r.linked) return false;
    return receiptMatchesSearch(r, query);
  });

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">
          {open ? open.title : 'Receipts'}
        </h1>
        <p className="text-slate-600 mt-1">
          {open
            ? `${open.detail}. Numbers follow the financial year.`
            : 'Numbered by the date read off the receipt, oldest first, not by the day it was snapped. FY 2025-2026 starts at 1. FY 2026-2027 starts at 1 on 1 July and keeps counting through June. Receipts with the same date stay in the order they were snapped. The live list keeps receipts from the current month, and any receipt that is not classified yet. Use Edit to correct a date or amount, including inside an archive folder. Use Recrop on desktop to trim wasted space.'}
        </p>
      </div>

      {open ? (
        <button
          type="button"
          onClick={() => setOpenFolder(null)}
          className="mb-4 px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        >
          ← Receipts
        </button>
      ) : (
        <div className="flex flex-col gap-3 mb-4">
          {folders.map((folder) => {
            const count = receipts.filter(
              (r) =>
                !receiptStaysLive(r.docket?.date, today) &&
                receiptArchiveFolderId(r.docket?.date) === folder.id
            ).length;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setOpenFolder(folder.id)}
                className="w-full text-left bg-white border border-slate-300 rounded-2xl px-5 py-4 hover:bg-slate-50"
              >
                <span className="block font-semibold text-slate-900">
                  {folder.title}
                </span>
                <span className="block text-sm text-slate-600 mt-0.5">
                  {folder.detail}
                  {loading
                    ? ''
                    : ` · ${count} receipt${count === 1 ? '' : 's'}`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Supplier and amount, e.g. Woolworths 79.13"
        aria-label="Search receipts by supplier and amount"
        className="w-full mb-4 bg-white border border-slate-300 rounded-2xl px-5 py-3 text-slate-900"
      />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {(
          [
            ['all', 'All'],
            ['inbox', 'Waiting for bank'],
            ['linked', 'Matched'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg border ${
              filter === key
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void load()}
          className="ml-auto px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading receipts…</p>
      ) : error ? (
        <p className="text-red-600 mb-4">{error}</p>
      ) : null}

      {!loading && !error && queryActive && visible.length > 0 ? (
        <p className="text-sm text-slate-500 mb-3">
          {visible.length} receipt{visible.length === 1 ? '' : 's'}
        </p>
      ) : null}

      {!loading && !error && visible.length === 0 ? (
        <p className="text-slate-500">
          {queryActive
            ? 'No receipts match that supplier and amount.'
            : open
              ? `No receipts in ${open.title}.`
              : receipts.length > 0
                ? 'No current-month or unclassified receipts. Earlier receipts are in the folders above.'
                : 'No receipts yet. Capture one from the Alerts home page, then refresh here.'}
        </p>
      ) : null}

      {!loading && visible.length > 0 ? (
        <ul className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white">
          {visible.map((r) => {
            const isImage = (r.mimeType || '').startsWith('image/');
            const caption =
              r.caption ||
              (r.captionAlias && r.captionAmount != null
                ? `${r.captionAlias} ${r.captionAmount}`
                : r.originalFilename || 'Untitled receipt');
            const busy = deletingId === r.id;
            return (
              <li key={r.id} className="flex gap-4 py-4 items-start">
                <div className="shrink-0 flex flex-col items-center gap-2">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block w-20 h-20 rounded-md overflow-hidden bg-slate-100 border border-slate-200"
                    title="Open receipt"
                  >
                    {isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.url}
                        alt={caption}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs text-slate-500 px-1 text-center">
                        PDF
                      </span>
                    )}
                  </a>
                  {isImage ? (
                    <button
                      type="button"
                      disabled={deletingId !== null || cropSaving}
                      onClick={() => openRecrop(r)}
                      className="px-2.5 py-1 text-xs font-semibold rounded-md bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Recrop
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy || deletingId !== null}
                    onClick={() => void deleteReceipt(r)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {busy ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 text-lg leading-tight">
                    {r.ledgerNo != null ? (
                      <span className="text-slate-500 tabular-nums">
                        {r.ledgerNo}.{' '}
                      </span>
                    ) : null}
                    {caption}
                  </p>
                  {receiptAmount(r) != null ? (
                    <p className="text-slate-800 mt-0.5">
                      {formatAmount(receiptAmount(r) ?? undefined)}
                      {r.captionAlias ? (
                        <span className="text-slate-500 font-normal">
                          {' '}
                          · {r.captionAlias}
                        </span>
                      ) : null}
                    </p>
                  ) : (
                    <p className="text-sm text-amber-700 mt-1">
                      No receipt amount yet
                    </p>
                  )}
                  {r.docket?.date ? (
                    <p className="text-sm text-slate-600 mt-1">
                      Receipt date {r.docket.date}
                    </p>
                  ) : (
                    <p className="text-sm text-amber-700 mt-1">
                      No receipt date yet
                    </p>
                  )}
                  {editingId === r.id ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        value={dateDraft}
                        onChange={(e) => setDateDraft(e.target.value)}
                        placeholder="DD/MM/YYYY"
                        aria-label="Receipt date"
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-900"
                      />
                      <input
                        value={amountDraft}
                        onChange={(e) => setAmountDraft(e.target.value)}
                        placeholder="Amount"
                        inputMode="decimal"
                        aria-label="Receipt amount"
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-900 w-28"
                      />
                      <button
                        type="button"
                        disabled={dateSaving}
                        onClick={() => void saveEdit(r)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white disabled:opacity-60"
                      >
                        {dateSaving ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        disabled={dateSaving}
                        onClick={() => {
                          setEditingId(null);
                          setDateDraft('');
                          setAmountDraft('');
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(r.id);
                        setDateDraft(r.docket?.date || '');
                        const amount = receiptAmount(r);
                        setAmountDraft(amount != null ? amount.toFixed(2) : '');
                      }}
                      className="mt-2 px-2.5 py-1 text-xs font-semibold rounded-md bg-sky-600 text-white hover:bg-sky-700"
                    >
                      Edit
                    </button>
                  )}
                  <p className="text-sm text-slate-500 mt-1">
                    Snapped {formatWhen(r.uploadedAt)}
                  </p>
                  <p className="text-sm mt-1">
                    {r.linked ? (
                      <span className="text-emerald-700">
                        Matched to bank entry
                      </span>
                    ) : (
                      <span className="text-amber-700">
                        Waiting for CSV match
                      </span>
                    )}
                  </p>
                  {r.docket ? (
                    <details className="mt-2 text-sm text-slate-700">
                      <summary className="cursor-pointer font-medium text-slate-800">
                        Docket breakdown
                        {r.docket.lineItems?.length
                          ? ` · ${r.docket.lineItems.length} lines`
                          : ''}
                      </summary>
                      <div className="mt-2 space-y-1 pl-1">
                        {r.docket.vendor ? (
                          <p>
                            <span className="text-slate-500">Supplier:</span>{' '}
                            {r.docket.vendor}
                          </p>
                        ) : null}
                        {r.docket.date ? (
                          <p>
                            <span className="text-slate-500">Date:</span>{' '}
                            {r.docket.date}
                          </p>
                        ) : (
                          <p>
                            <span className="text-slate-500">Date:</span> not read
                          </p>
                        )}
                        {r.docket.invoiceReceiptId ? (
                          <p>
                            <span className="text-slate-500">Receipt #:</span>{' '}
                            {r.docket.invoiceReceiptId}
                          </p>
                        ) : null}
                        {r.docket.abn ? (
                          <p>
                            <span className="text-slate-500">ABN:</span>{' '}
                            {r.docket.abn}
                          </p>
                        ) : null}
                        {r.docket.subtotal != null ? (
                          <p>
                            <span className="text-slate-500">Subtotal:</span>{' '}
                            {formatAmount(r.docket.subtotal)}
                          </p>
                        ) : null}
                        {r.docket.tax != null ? (
                          <p>
                            <span className="text-slate-500">GST:</span>{' '}
                            {formatAmount(r.docket.tax)}
                          </p>
                        ) : null}
                        {(r.docket.amountPaid ?? r.docket.total) != null ? (
                          <p>
                            <span className="text-slate-500">Total:</span>{' '}
                            {formatAmount(
                              r.docket.amountPaid ?? r.docket.total ?? undefined
                            )}
                          </p>
                        ) : null}
                        {r.docket.paymentMethod ? (
                          <p>
                            <span className="text-slate-500">Paid:</span>{' '}
                            {r.docket.paymentMethod}
                          </p>
                        ) : null}
                        {(r.docket.lineItems || []).length > 0 ? (
                          <ul className="mt-2 border-t border-slate-200 pt-2 space-y-1">
                            {r.docket.lineItems!.map((line, i) => (
                              <li
                                key={`${line.description}-${i}`}
                                className="flex justify-between gap-3"
                              >
                                <span className="min-w-0">
                                  {line.description}
                                  {line.quantity != null
                                    ? ` × ${line.quantity}`
                                    : ''}
                                </span>
                                <span className="shrink-0 tabular-nums">
                                  {line.amount != null
                                    ? formatAmount(line.amount)
                                    : '—'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </details>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {cropTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15,23,42,0.65)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Recrop receipt"
        >
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] overflow-auto p-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Recrop receipt
                </h2>
                <p className="text-sm text-slate-600">
                  {cropTarget.caption || cropTarget.originalFilename}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !cropSaving && setCropTarget(null)}
                className="text-slate-500 hover:text-slate-800 text-sm font-medium"
              >
                Close
              </button>
            </div>
            <ReceiptCropEditor
              key={cropTarget.id + cropTarget.url}
              src={`${cropTarget.url}${cropTarget.url.includes('?') ? '&' : '?'}edit=1`}
              initialCrop={FULL_CROP}
              theme="light"
              onCropChange={setCrop}
            />
            {cropError ? (
              <p className="text-red-600 text-sm mt-3">{cropError}</p>
            ) : null}
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                disabled={cropSaving}
                onClick={() => setCropTarget(null)}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cropSaving}
                onClick={() => void saveRecrop()}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {cropSaving ? 'Saving…' : 'Save crop'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AccountingReceiptsPage() {
  return (
    <AccountingGate section="Receipts">
      <ReceiptsLedger />
    </AccountingGate>
  );
}
