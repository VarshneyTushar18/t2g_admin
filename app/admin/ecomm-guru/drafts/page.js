"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as api from "../services/ecommGuruService";
import "../ecomm-guru.css";

function statusLabel(d) {
  const s = d.wordpress_push_status;
  if (s === "pushed") return "On WordPress";
  if (s === "processing") return "Pushing…";
  if (s === "failed") return "Push failed";
  return "Admin only";
}

export default function EcommGuruDraftsPage() {
  const router = useRouter();
  const { loading: authLoading, canView, canEdit, isReadOnly } = useAuth();
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pushingId, setPushingId] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canEditModule = canEdit("ecomm_guru_blogs") && !isReadOnly("ecomm_guru_blogs");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setDrafts(await api.listDrafts());
    } catch (err) {
      setError(err.message || "Failed to load drafts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!canView("ecomm_guru_blogs")) {
      router.replace("/admin");
      return;
    }
    load();
  }, [authLoading, canView, router, load]);

  const pushDraft = async (id, publishLive) => {
    setPushingId(id);
    setError("");
    setSuccess("");
    try {
      const res = await api.pushDraftToWordPress(id, { publishLive });
      setSuccess(
        res.published
          ? `Draft ${id} published live. ${res.live_url || ""}`
          : `Draft ${id} saved on WordPress as draft.`,
      );
      await load();
    } catch (err) {
      setError(err.message || "Push failed");
    } finally {
      setPushingId(null);
    }
  };

  const requestApproval = async (id) => {
    setApprovingId(id);
    setError("");
    setSuccess("");
    try {
      await api.requestDraftApproval(id);
      setSuccess(`Approval email sent for draft #${id}`);
    } catch (err) {
      setError(err.message || "Failed to send approval");
    } finally {
      setApprovingId(null);
    }
  };

  const removeDraft = async (id) => {
    if (!confirm(`Delete draft #${id} from Admin? WordPress post is not removed.`)) return;
    setDeletingId(id);
    try {
      await api.deleteDraft(id);
      setSuccess(`Deleted draft #${id}`);
      await load();
    } catch (err) {
      setError(err.message || "Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="egb-page">
        <p>Loading drafts…</p>
      </div>
    );
  }

  return (
    <div className="egb-page">
      <div className="egb-hero">
        <h1>Drafts</h1>
        <p>E-comm Guru blog drafts — push manually or use approval email flow.</p>
        <Link href="/admin/ecomm-guru/agent" className="egb-hero-link">
          Open Blog Agent →
        </Link>
      </div>

      {error && <div className="egb-alert err">{error}</div>}
      {success && <div className="egb-alert ok">{success}</div>}

      <div className="egb-card">
        <table className="egb-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>WordPress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.title}</strong>
                  <div style={{ fontSize: "0.8rem", color: "#64748b" }}>#{d.id} · {d.slug}</div>
                  {d.live_url && (
                    <a href={d.live_url} target="_blank" rel="noreferrer" style={{ fontSize: "0.8rem" }}>
                      View on site
                    </a>
                  )}
                </td>
                <td>{d.status}</td>
                <td>{statusLabel(d)}</td>
                <td>
                  {canEditModule && (
                    <div className="egb-actions" style={{ flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="egb-btn egb-btn-secondary"
                        disabled={approvingId === d.id}
                        onClick={() => requestApproval(d.id)}
                      >
                        {approvingId === d.id ? "…" : "Send approval"}
                      </button>
                      <button
                        type="button"
                        className="egb-btn egb-btn-secondary"
                        disabled={pushingId === d.id}
                        onClick={() => pushDraft(d.id, false)}
                      >
                        {pushingId === d.id ? "…" : "WP draft"}
                      </button>
                      <button
                        type="button"
                        className="egb-btn egb-btn-primary"
                        disabled={pushingId === d.id}
                        onClick={() => pushDraft(d.id, true)}
                      >
                        {pushingId === d.id ? "…" : "Publish live"}
                      </button>
                      <button
                        type="button"
                        className="egb-btn egb-btn-secondary"
                        disabled={deletingId === d.id}
                        onClick={() => removeDraft(d.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!drafts.length && <p style={{ color: "#64748b" }}>No drafts yet. Use the Blog Agent.</p>}
      </div>
    </div>
  );
}