import { promises as fs } from "fs";
import { getAccountingDataDir, getAtoNotesFilePath } from "@/lib/dataPaths";

export type AtoNote = {
  id: string;
  /** YYYY-MM-DD, the day the note is about. */
  date: string;
  text: string;
  createdAt: string;
};

type AtoNoteStore = { notes: AtoNote[] };

function newId() {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isValidDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

async function readStore(): Promise<AtoNoteStore> {
  try {
    const raw = await fs.readFile(getAtoNotesFilePath(), "utf8");
    const parsed = JSON.parse(raw) as { notes?: unknown };
    const notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    return {
      notes: notes.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const note = row as Partial<AtoNote>;
        const date = String(note.date || "").trim();
        const text = String(note.text || "").trim();
        const id = String(note.id || "").trim();
        if (!id || !text || !isValidDate(date)) return [];
        return [
          {
            id,
            date,
            text,
            createdAt: String(note.createdAt || ""),
          },
        ];
      }),
    };
  } catch {
    return { notes: [] };
  }
}

async function writeStore(store: AtoNoteStore) {
  await fs.mkdir(getAccountingDataDir(), { recursive: true });
  await fs.writeFile(
    getAtoNotesFilePath(),
    JSON.stringify(store, null, 2),
    "utf8"
  );
}

function byDateDesc(a: AtoNote, b: AtoNote) {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

export async function listAtoNotes(): Promise<AtoNote[]> {
  const store = await readStore();
  return [...store.notes].sort(byDateDesc);
}

export async function addAtoNote(input: {
  date: string;
  text: string;
}): Promise<AtoNote> {
  const date = String(input.date || "").trim();
  const text = String(input.text || "").trim();
  if (!isValidDate(date)) throw new Error("Choose a date");
  if (!text) throw new Error("Write the note");
  if (text.length > 4000) throw new Error("Note is too long");
  const store = await readStore();
  const note: AtoNote = {
    id: newId(),
    date,
    text,
    createdAt: new Date().toISOString(),
  };
  store.notes.push(note);
  await writeStore(store);
  return note;
}

export async function deleteAtoNote(id: string): Promise<boolean> {
  const target = String(id || "").trim();
  if (!target) return false;
  const store = await readStore();
  const next = store.notes.filter((note) => note.id !== target);
  if (next.length === store.notes.length) return false;
  await writeStore({ notes: next });
  return true;
}
