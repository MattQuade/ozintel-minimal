"use client";

import { useEffect, useRef, useState } from "react";
import { eastCoastDateLabel, eastCoastStamp } from "@/lib/forum/stamp";

type ForumPost = {
  id: string;
  text: string;
  postedAt: string;
};

export default function ForumPage() {
  const [dateLabel, setDateLabel] = useState(() => eastCoastDateLabel());
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState("");
  const clockRef = useRef(new Date());

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      clockRef.current = now;
      const next = eastCoastDateLabel(now);
      setDateLabel((current) => (current === next ? current : next));
    };
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/forum", { cache: "no-store", credentials: "include" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!cancelled && res.status !== 401 && res.status !== 403) {
            setStatus(data.error || "Could not load the forum");
          }
          return;
        }
        if (!cancelled) setPosts(Array.isArray(data.posts) ? data.posts : []);
      })
      .catch(() => {
        if (!cancelled) setStatus("Could not load the forum");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async () => {
    const body = text.trim();
    if (!body) {
      setStatus("Write the post.");
      return;
    }
    setSaving(true);
    setStatus("");
    try {
      const res = await fetch("/api/forum", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: body,
          takenAt: clockRef.current.toISOString(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || "Could not post");
        return;
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setText("");
    } catch {
      setStatus("Could not post.");
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async (id: string) => {
    const body = draft.trim();
    if (!body) {
      setStatus("Write the post.");
      return;
    }
    setStatus("");
    try {
      const res = await fetch("/api/forum", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, text: body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || "Could not save");
        return;
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setEditingId("");
      setDraft("");
    } catch {
      setStatus("Could not save.");
    }
  };

  const removePost = async (id: string) => {
    setStatus("");
    try {
      const res = await fetch("/api/forum", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatus(data.error || "Could not delete");
        return;
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      if (editingId === id) {
        setEditingId("");
        setDraft("");
      }
    } catch {
      setStatus("Could not delete.");
    }
  };

  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: "28px 16px 64px",
      }}
    >
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <p style={{ margin: "0 0 8px" }}>
          <a href="/" style={{ color: "#94a3b8", textDecoration: "none" }}>
            ← OzIntel
          </a>
        </p>
        <h1 style={{ color: "#5eead4", margin: "10px 0 18px", fontSize: "2.4rem" }}>
          Forum
        </h1>
        <p
          style={{
            margin: "0 0 16px",
            color: "#e2e8f0",
            fontSize: "1.35rem",
            fontWeight: 600,
          }}
        >
          {dateLabel}
        </p>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={6}
          maxLength={4000}
          placeholder="Write a post"
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "14px",
            borderRadius: "12px",
            border: "1px solid #334155",
            background: "#1e2937",
            color: "white",
            font: "inherit",
            fontSize: "1.05rem",
            resize: "vertical",
          }}
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={saving}
          style={{
            marginTop: 12,
            padding: "14px 22px",
            fontSize: "1.05rem",
            fontWeight: 700,
            border: "none",
            borderRadius: "12px",
            background: "#0f766e",
            color: "white",
            cursor: "pointer",
          }}
        >
          {saving ? "Posting…" : "Submit"}
        </button>
        {status ? (
          <p role="status" style={{ color: "#fca5a5", marginTop: 12 }}>
            {status}
          </p>
        ) : null}
        <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 14 }}>
          {posts.map((post) => (
            <article
              key={post.id}
              style={{
                background: "#1e2937",
                borderRadius: 12,
                padding: "14px 16px",
                textAlign: "left",
              }}
            >
              <p style={{ margin: "0 0 8px", color: "#94a3b8", fontSize: "0.95rem" }}>
                {eastCoastStamp(new Date(post.postedAt))}
              </p>
              {editingId === post.id ? (
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={4}
                  maxLength={4000}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #334155",
                    background: "#0f172a",
                    color: "white",
                    font: "inherit",
                    fontSize: "1.05rem",
                    resize: "vertical",
                  }}
                />
              ) : (
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{post.text}</p>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    if (editingId === post.id) {
                      void saveEdit(post.id);
                      return;
                    }
                    setEditingId(post.id);
                    setDraft(post.text);
                    setStatus("");
                  }}
                  style={{
                    padding: "6px 12px",
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    border: "none",
                    borderRadius: "8px",
                    background: "#2563eb",
                    color: "white",
                    cursor: "pointer",
                  }}
                >
                  {editingId === post.id ? "Save" : "Edit"}
                </button>
                <button
                  type="button"
                  onClick={() => void removePost(post.id)}
                  style={{
                    padding: "6px 12px",
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    border: "none",
                    borderRadius: "8px",
                    background: "#dc3545",
                    color: "white",
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
