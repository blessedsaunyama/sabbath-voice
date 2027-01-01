"use client";

import * as React from "react";
import Link from "next/link";
import { Flag, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, cn } from "@/lib/utils";

export type CommentItem = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  userId: string;
  parentId: string | null;
  author: string;
  affiliation?: string | null;
  isMine: boolean;
};

export function CommentSection({
  sermonId,
  initialComments,
  authenticated,
}: {
  sermonId: string;
  initialComments: CommentItem[];
  authenticated: boolean;
}) {
  const [comments, setComments] = React.useState(initialComments);
  const [body, setBody] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editBody, setEditBody] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function reload() {
    const res = await fetch(`/api/sermons/${sermonId}/comments`);
    if (res.ok) setComments(await res.json());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/sermons/${sermonId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, parentId: replyTo }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`; return; }
      if (!res.ok) { setError(data.error || "Could not post your comment."); return; }
      setBody("");
      setReplyTo(null);
      await reload();
    } finally { setBusy(false); }
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/comments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: editBody }),
    });
    if (res.ok) { setEditingId(null); await reload(); }
    else setError("Could not update comment.");
  }

  async function remove(id: string) {
    const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (res.ok) await reload();
    else setError("Could not delete comment.");
  }

  async function report(id: string) {
    const reason = window.prompt("Why are you reporting this comment?", "Inappropriate or spam");
    if (!reason) return;
    const res = await fetch(`/api/comments/${id}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) window.alert("Thank you. Our moderation team will review this report.");
    else setError("Could not submit report.");
  }

  const roots = comments.filter((c) => !c.parentId);

  return (
    <section aria-labelledby="comments-heading" className="mt-12">
      <h2 id="comments-heading" className="sv-serif flex items-center gap-2 text-2xl font-bold text-ink">
        <MessageCircle className="h-5 w-5 text-gold" /> Discussion ({comments.length})
      </h2>

      {authenticated ? (
        <form onSubmit={submit} className="mt-5 rounded-2xl border border-line bg-card p-4">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span>Replying to a comment</span>
              <button type="button" onClick={() => setReplyTo(null)} className="font-semibold text-green">Cancel</button>
            </div>
          )}
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share a reflection, testimony or question…"
            maxLength={2000}
            required
          />
          {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-muted">Be kind and respectful. Comments are moderated.</span>
            <Button type="submit" disabled={busy || body.trim().length < 2}>{busy ? "Posting…" : "Post comment"}</Button>
          </div>
        </form>
      ) : (
        <div className="mt-5 rounded-2xl border border-line bg-card p-5 text-sm text-muted">
          <Link href={`/login?next=${encodeURIComponent(`/sermons/${sermonId}`)}`} className="font-semibold text-green hover:underline">Sign in</Link> to join the conversation, save sermons and keep your listening progress.
        </div>
      )}

      <div className="mt-6 space-y-5">
        {roots.length === 0 ? (
          <p className="text-sm text-muted">No comments yet. Be the first to share a reflection.</p>
        ) : roots.map((c) => (
          <div key={c.id} className="space-y-3">
            <CommentRow
              comment={c}
              onReply={() => { setReplyTo(c.id); setBody(""); }}
              onEdit={() => { setEditingId(c.id); setEditBody(c.body); }}
              onDelete={() => remove(c.id)}
              onReport={() => report(c.id)}
              editing={editingId === c.id}
              editBody={editBody}
              setEditBody={setEditBody}
              saveEdit={() => saveEdit(c.id)}
              cancelEdit={() => setEditingId(null)}
            />
            {comments.filter((r) => r.parentId === c.id).map((reply) => (
              <div key={reply.id} className="ml-6 border-l-2 border-line pl-4 sm:ml-10">
                <CommentRow
                  comment={reply}
                  onReply={() => { setReplyTo(c.id); setBody(""); }}
                  onEdit={() => { setEditingId(reply.id); setEditBody(reply.body); }}
                  onDelete={() => remove(reply.id)}
                  onReport={() => report(reply.id)}
                  editing={editingId === reply.id}
                  editBody={editBody}
                  setEditBody={setEditBody}
                  saveEdit={() => saveEdit(reply.id)}
                  cancelEdit={() => setEditingId(null)}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function CommentRow({
  comment,
  onReply,
  onEdit,
  onDelete,
  onReport,
  editing,
  editBody,
  setEditBody,
  saveEdit,
  cancelEdit,
}: {
  comment: CommentItem;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReport: () => void;
  editing: boolean;
  editBody: string;
  setEditBody: (v: string) => void;
  saveEdit: () => void;
  cancelEdit: () => void;
}) {
  return (
    <article className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-chip text-xs font-bold text-green">
          {comment.author.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{comment.author}</p>
          {comment.affiliation ? <p className="text-xs text-muted">{comment.affiliation}</p> : null}
          <p className="text-xs text-muted">{formatDate(comment.createdAt)}{comment.status === "pending" ? " · Pending moderation" : ""}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onReply} className="text-xs">Reply</Button>
          {comment.isMine ? (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit} aria-label="Edit comment"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600" onClick={onDelete} aria-label="Delete comment"><Trash2 className="h-3.5 w-3.5" /></Button>
            </>
          ) : (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted" onClick={onReport} aria-label="Report comment"><Flag className="h-3.5 w-3.5" /></Button>
          )}
        </div>
      </div>
      {editing ? (
        <div className="mt-3 space-y-2">
          <Textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" onClick={saveEdit}>Save</Button>
            <Button size="sm" variant="ghost" onClick={cancelEdit}>Cancel</Button>
          </div>
        </div>
      ) : (
        <p className={cn("mt-3 whitespace-pre-wrap text-sm text-ink", comment.status === "removed" && "italic text-muted")}>{comment.body}</p>
      )}
    </article>
  );
}
