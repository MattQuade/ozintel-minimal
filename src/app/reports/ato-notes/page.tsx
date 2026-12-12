'use client';

import { useEffect, useState } from 'react';
import AccountingGate from '@/components/AccountingGate';

type AtoNote = {
  id: string;
  date: string;
  text: string;
  createdAt: string;
};

function todayLocalISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDay(isoDate: string) {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-AU', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export default function AtoNotesPage() {
  const [notes, setNotes] = useState<AtoNote[]>([]);
  const [date, setDate] = useState(todayLocalISO());
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/reports/ato-notes', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load notes');
        if (!cancelled) setNotes(Array.isArray(data.notes) ? data.notes : []);
      })
      .catch((error: Error) => {
        if (!cancelled) setStatus(error.message || 'Could not load notes');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const addNote = async () => {
    const body = text.trim();
    if (!date) {
      setStatus('Choose a date.');
      return;
    }
    if (!body) {
      setStatus('Write the note.');
      return;
    }
    setSaving(true);
    setStatus('Saving…');
    try {
      const res = await fetch('/api/reports/ato-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, text: body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || 'Could not save note');
        return;
      }
      setNotes(Array.isArray(data.notes) ? data.notes : []);
      setText('');
      setDate(todayLocalISO());
      setStatus('Note saved.');
    } catch {
      setStatus('Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const removeNote = async (id: string) => {
    setStatus('Removing…');
    try {
      const res = await fetch('/api/reports/ato-notes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || 'Could not remove note');
        return;
      }
      setNotes(Array.isArray(data.notes) ? data.notes : []);
      setStatus('Note removed.');
    } catch {
      setStatus('Could not remove note.');
    }
  };

  return (
    <AccountingGate section="Reports" backHref="/reports" backLabel="← Back to Reports">
      <div className="p-8 max-w-3xl mx-auto">
        <h1 className="text-4xl font-bold mb-3">Notes to ATO/Accountant</h1>
        <p className="text-gray-600 mb-8">
          Dated notes to clarify transactions at the end of the financial year.
          They stay with this account.
        </p>

        <div className="bg-white rounded-3xl p-6 shadow-sm mb-8">
          <label className="block text-sm text-gray-500 mb-4">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-gray-900"
            />
          </label>
          <label className="block text-sm text-gray-500 mb-4">
            Note
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="What this transaction was for"
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-gray-900"
            />
          </label>
          <button
            type="button"
            onClick={() => void addNote()}
            disabled={saving}
            className="rounded-2xl bg-green-600 px-5 py-3 font-semibold text-white disabled:bg-gray-400"
          >
            {saving ? 'Saving…' : 'Add note'}
          </button>
          {status ? <p className="mt-4 text-sm">{status}</p> : null}
        </div>

        {loading ? <p>Loading notes…</p> : null}
        {!loading && notes.length === 0 ? (
          <p className="text-gray-500">No notes yet.</p>
        ) : (
          <ul className="space-y-4">
            {notes.map((note) => (
              <li key={note.id} className="bg-white rounded-3xl p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-2xl font-semibold">{formatDay(note.date)}</p>
                    <p className="mt-3 whitespace-pre-wrap text-gray-800">{note.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeNote(note.id)}
                    className="shrink-0 rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AccountingGate>
  );
}
