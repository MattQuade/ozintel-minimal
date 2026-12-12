import { NextResponse } from "next/server";
import { addAtoNote, deleteAtoNote, listAtoNotes } from "@/lib/accounting/atoNotes";
import { requireAccountingAccess } from "@/lib/accounting/requireAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const access = await requireAccountingAccess(req);
  if (!access.ok) return access.response;
  return access.run(async () => {
    const notes = await listAtoNotes();
    return NextResponse.json(
      { success: true, notes },
      { headers: { "Cache-Control": "no-store" } }
    );
  });
}

export async function POST(req: Request) {
  const access = await requireAccountingAccess(req);
  if (!access.ok) return access.response;
  return access.run(async () => {
    try {
      const body = await req.json().catch(() => ({}));
      const note = await addAtoNote({
        date: body.date,
        text: body.text,
      });
      const notes = await listAtoNotes();
      return NextResponse.json({ success: true, note, notes });
    } catch (error) {
      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : "Could not save note",
        },
        { status: 400 }
      );
    }
  });
}

export async function DELETE(req: Request) {
  const access = await requireAccountingAccess(req);
  if (!access.ok) return access.response;
  return access.run(async () => {
    const body = await req.json().catch(() => ({}));
    const removed = await deleteAtoNote(String(body.id || ""));
    if (!removed) {
      return NextResponse.json(
        { success: false, error: "Note not found" },
        { status: 404 }
      );
    }
    const notes = await listAtoNotes();
    return NextResponse.json({ success: true, notes });
  });
}
