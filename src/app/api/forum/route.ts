import { NextResponse } from "next/server";
import { requireForumAccess } from "@/lib/forum/access";
import {
  addForumPost,
  deleteForumPost,
  listForumPosts,
  updateForumPost,
} from "@/lib/forum/posts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const access = await requireForumAccess(req);
  if (!access.ok) return access.response;
  const posts = await listForumPosts();
  return NextResponse.json(
    { success: true, posts },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const access = await requireForumAccess(req);
  if (!access.ok) return access.response;
  try {
    const body = await req.json().catch(() => ({}));
    const post = await addForumPost({
      text: body.text,
      takenAt: body.takenAt,
    });
    const posts = await listForumPosts();
    return NextResponse.json({ success: true, post, posts });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Could not post",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const access = await requireForumAccess(req);
  if (!access.ok) return access.response;
  try {
    const body = await req.json().catch(() => ({}));
    await updateForumPost(String(body.id || ""), String(body.text || ""));
    const posts = await listForumPosts();
    return NextResponse.json({ success: true, posts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save";
    return NextResponse.json(
      { success: false, error: message },
      { status: message === "Post not found" ? 404 : 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const access = await requireForumAccess(req);
  if (!access.ok) return access.response;
  const body = await req.json().catch(() => ({}));
  const removed = await deleteForumPost(String(body.id || ""));
  if (!removed) {
    return NextResponse.json(
      { success: false, error: "Post not found" },
      { status: 404 }
    );
  }
  const posts = await listForumPosts();
  return NextResponse.json({ success: true, posts });
}
