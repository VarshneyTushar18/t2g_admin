"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as api from "../services/ecommGuruService";
import "../ecomm-guru.css";

const STATUS_FILTERS = [
  { value: "any", label: "All statuses" },
  { value: "publish", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending review" },
  { value: "future", label: "Scheduled" },
  { value: "private", label: "Private" },
  { value: "trash", label: "Trash" },
];

function statusBadge(status) {
  const map = {
    publish: "ok",
    draft: "warn",
    trash: "err",
    pending: "warn",
    future: "warn",
    private: "warn",
  };
  return map[status] || "neutral";
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function EcommGuruSitePostsPage() {
  const router = useRouter();
  const { loading: authLoading, canView, canEdit, isReadOnly } = useAuth();
  const canEditModule = canEdit("ecomm_guru_blogs") && !isReadOnly("ecomm_guru_blogs");

  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("any");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusNote, setStatusNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.listWordPressPosts({
        page,
        perPage: 20,
        status: statusFilter,
        search,
      });
      setPosts(data.posts || []);
      setTotalPages(data.total_pages || 1);
      setTotal(data.total ?? (data.posts || []).length);
      setStatusNote(data.status_filter_note || "");
    } catch (err) {
      setError(err.message || "Failed to load site posts");
      setPosts([]);
      setStatusNote("");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    if (authLoading) return;
    if (!canView("ecomm_guru_blogs")) {
      router.replace("/admin");
      return;
    }
    load();
  }, [authLoading, canView, router, load]);

  const runSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const trashPost = async (post, mode) => {
    const msg =
      mode === "purge"
        ? `Remove post #${post.id} from the website completely?\n\n"${post.title}"\n\nThis trashes then permanently deletes. Cannot be undone.`
        : mode === "forever"
          ? `Permanently DELETE trashed post #${post.id}?\n\n"${post.title}"\n\nCannot be undone.`
          : `Move post #${post.id} to Trash on ecomm-guru.in?\n\n"${post.title}"\n\nIt will leave the live site but stay in WordPress Trash.`;
    if (!confirm(msg)) return;
    setRemovingId(post.id);
    setError("");
    setSuccess("");
    try {
      const res = await api.deleteWordPressPost(post.id, {
        forcePermanent: mode === "forever",
        purgeFromSite: mode === "purge",
      });
      setSuccess(res.note || "Updated on WordPress.");
      await load();
    } catch (err) {
      setError(err.message || "Action failed");
    } finally {
      setRemovingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="egb-page">
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <div className="egb-page" style={{ maxWidth: 1100 }}>
      <div className="egb-hero">
        <h1>Site posts</h1>
        <p>
          Live catalog from <strong>www.ecomm-guru.in</strong> via WordPress REST API. Edit full
          content in wp-admin. Published posts: use <strong>Move to trash</strong> (recoverable) or{" "}
          <strong>Delete from site</strong> (gone completely).
        </p>
        <Link href="/admin/ecomm-guru/wordpress" className="egb-hero-link">
          WordPress credentials →
        </Link>
      </div>

      {error && <div className="egb-alert err">{error}</div>}
      {success && <div className="egb-alert ok">{success}</div>}
      {statusNote && (
        <div className="egb-alert warn" style={{ marginBottom: "1rem" }}>
          {statusNote}
        </div>
      )}

      <div className="egb-card" style={{ marginBottom: "1rem" }}>
        <form className="egb-toolbar" onSubmit={runSearch}>
          <div className="egb-toolbar-field">
            <label className="egb-field-label" htmlFor="egb-site-posts-search">
              Search title
            </label>
            <input
              id="egb-site-posts-search"
              type="search"
              className="egb-toolbar-input"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="GST, Meesho, Flipkart…"
            />
          </div>
          <div className="egb-toolbar-field">
            <label className="egb-field-label" htmlFor="egb-site-posts-status">
              Status
            </label>
            <select
              id="egb-site-posts-status"
              className="egb-toolbar-input"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="egb-toolbar-field egb-toolbar-field--action">
            <span className="egb-field-label egb-field-label--spacer">Search</span>
            <button type="submit" className="egb-btn egb-btn-primary egb-toolbar-submit">
              Search
            </button>
          </div>
        </form>
        <p className="egb-toolbar-meta">
          {loading ? "Loading…" : `${total} post(s) · page ${page} of ${totalPages}`}
        </p>
      </div>

      <div className="egb-card">
        <div className="egb-table-wrap">
        <table className="egb-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Published</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.title || "(no title)"}</strong>
                  <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                    WP #{p.id} · /{p.slug}
                  </div>
                  {p.admin_draft_id ? (
                    <div style={{ fontSize: "0.8rem", marginTop: 4 }}>
                      <Link href="/admin/ecomm-guru/drafts">Admin draft #{p.admin_draft_id}</Link>
                    </div>
                  ) : null}
                </td>
                <td>
                  <span className={`egb-badge ${statusBadge(p.status)}`}>{p.status}</span>
                </td>
                <td style={{ fontSize: "0.85rem", color: "#475569" }}>{formatDate(p.date)}</td>
                <td>
                  <div className="egb-actions" style={{ flexWrap: "wrap" }}>
                    {p.link && p.status === "publish" ? (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noreferrer"
                        className="egb-btn egb-btn-secondary"
                      >
                        View live
                      </a>
                    ) : null}
                    {canEditModule && p.status !== "trash" ? (
                      <>
                        <button
                          type="button"
                          className="egb-btn egb-btn-secondary"
                          disabled={removingId === p.id}
                          onClick={() => trashPost(p, "trash")}
                        >
                          {removingId === p.id ? "…" : "Move to trash"}
                        </button>
                        <button
                          type="button"
                          className="egb-btn egb-btn-secondary"
                          disabled={removingId === p.id}
                          onClick={() => trashPost(p, "purge")}
                          title="Trash then permanently delete"
                        >
                          Delete from site
                        </button>
                      </>
                    ) : null}
                    {canEditModule && p.status === "trash" ? (
                      <button
                        type="button"
                        className="egb-btn egb-btn-secondary"
                        disabled={removingId === p.id}
                        onClick={() => trashPost(p, "forever")}
                        title="Permanent delete"
                      >
                        Delete forever
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {!loading && !posts.length && (
          <p style={{ color: "#64748b" }}>
            No posts match. Check WordPress settings or try another filter.
          </p>
        )}

        {totalPages > 1 && (
          <div className="egb-actions" style={{ marginTop: "1rem" }}>
            <button
              type="button"
              className="egb-btn egb-btn-secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span style={{ alignSelf: "center", fontSize: "0.9rem", color: "#64748b" }}>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              className="egb-btn egb-btn-secondary"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      <p style={{ fontSize: "0.85rem", color: "#94a3b8", marginTop: "1rem" }}>
        AI-generated drafts not yet on WordPress appear under{" "}
        <Link href="/admin/ecomm-guru/drafts">Drafts</Link> only.
      </p>
    </div>
  );
}