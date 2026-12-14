import { promises as fs } from "fs";
import path from "path";
import { getForumPostsPath } from "@/lib/dataPaths";

export type ForumPost = {
  id: string;
  text: string;
  /** ISO instant captured when Submit was pressed. */
  postedAt: string;
};

const MAX_TEXT = 4000;
const MAX_DRIFT_MS = 2 * 60 * 1000;

function newId() {
  return `post-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function readPosts(): Promise<ForumPost[]> {
  try {
    const raw = await fs.readFile(getForumPostsPath(), "utf8");
    const parsed = JSON.parse(raw) as { posts?: unknown };
    const rows = Array.isArray(parsed.posts) ? parsed.posts : [];
    return rows.flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const post = row as Partial<ForumPost>;
      const id = String(post.id || "").trim();
      const text = String(post.text || "").trim();
      const postedAt = String(post.postedAt || "").trim();
      if (!id || !text || Number.isNaN(Date.parse(postedAt))) return [];
      return [{ id, text, postedAt }];
    });
  } catch {
    return [];
  }
}

async function writePosts(posts: ForumPost[]) {
  const filePath = getForumPostsPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ posts }, null, 2), "utf8");
  await fs.rename(tmp, filePath);
}

export async function listForumPosts(): Promise<ForumPost[]> {
  const posts = await readPosts();
  return posts.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}

/**
 * Stamp with the hidden east-coast clock if it matches the server.
 * A drifted phone clock falls back to the server instant.
 */
export function resolvePostedAt(takenAt: unknown, now = new Date()): string {
  const taken = new Date(String(takenAt || ""));
  const takenMs = taken.getTime();
  if (!Number.isFinite(takenMs)) return now.toISOString();
  if (Math.abs(now.getTime() - takenMs) > MAX_DRIFT_MS) return now.toISOString();
  return taken.toISOString();
}

export async function addForumPost(input: {
  text: string;
  takenAt?: unknown;
}): Promise<ForumPost> {
  const text = String(input.text || "").trim();
  if (!text) throw new Error("Write the post");
  if (text.length > MAX_TEXT) throw new Error("Post is too long");
  const posts = await readPosts();
  const post: ForumPost = {
    id: newId(),
    text,
    postedAt: resolvePostedAt(input.takenAt),
  };
  posts.push(post);
  await writePosts(posts);
  return post;
}

export async function updateForumPost(id: string, text: string): Promise<ForumPost> {
  const target = String(id || "").trim();
  const nextText = String(text || "").trim();
  if (!target) throw new Error("Post not found");
  if (!nextText) throw new Error("Write the post");
  if (nextText.length > MAX_TEXT) throw new Error("Post is too long");
  const posts = await readPosts();
  const index = posts.findIndex((post) => post.id === target);
  if (index < 0) throw new Error("Post not found");
  const updated: ForumPost = { ...posts[index], text: nextText };
  posts[index] = updated;
  await writePosts(posts);
  return updated;
}

export async function deleteForumPost(id: string): Promise<boolean> {
  const target = String(id || "").trim();
  if (!target) return false;
  const posts = await readPosts();
  const next = posts.filter((post) => post.id !== target);
  if (next.length === posts.length) return false;
  await writePosts(next);
  return true;
}
