"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as api from "../services/blog20Service";
import Blog20BotPanel from "../components/Blog20BotPanel";
import {
  botStatusEqual,
  useBlog20CombinedPoll,
} from "../hooks/useBlog20CombinedPoll";
import { blog20SettingsEqual, draftListsEqual } from "../utils/draftListStable";
import "../blog-2.0.css";

function statusLabel(d) {
  const s = d.mailerlite_push_status;
  if (s === "pushed") return "On MailerLite";
  if (s === "processing") return "Pushing…";
  if (s === "failed") return "Push failed";
  return "Admin only";
}

function newsletterLabel(d) {
  if (d.newsletter_campaign_id && d.newsletter_sent_at) return "Newsletter: Sent";
  if (d.newsletter_campaign_id) return "Newsletter: Campaign created";
  if (d.newsletter_error) return `Newsletter: Failed`;
  if (d.mailerlite_push_status === "pushed") return "Newsletter: Not sent";
  return null;
}

function shortErrorMessage(message, max = 120) {
  const text = String(message || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

export default function Blog20DraftsPage() {
  const router = useRouter();
  const { loading: authLoading, canView, canEdit, isReadOnly } = useAuth();
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pushingId, setPushingId] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [settings, setSettings] = useState(null);
  const [botStatus, setBotStatus] = useState(null);
  const [pollActive, setPollActive] = useState(false);

  const canEditModule = canEdit("blog_2_0") && !isReadOnly("blog_2_0");
  const canViewBlog20 = canView("blog_2_0");

  const loadInFlight = useRef(false);
  const initialLoadDone = useRef(false);

  const applyLiveSync = useCallback(({ bot, drafts: list, settings: s }) => {
    setBotStatus((prev) => (botStatusEqual(prev, bot) ? prev : bot));
    setDrafts((prev) => (draftListsEqual(prev, list) ? prev : list));
    setSettings((prev) => (blog20SettingsEqual(prev, s) ? prev : s));
  }, []);

  const refreshAllQuiet = useCallback(async () => {
    if (loadInFlight.current) return;
    loadInFlight.current = true;
    try {
      const bot = await api.getMailerLiteBotStatus();
      const [list, s] = await Promise.all([api.listDrafts(), api.getSettings()]);
      applyLiveSync({ bot, drafts: list, settings: s });
    } catch {
      /* ignore background refresh errors */
    } finally {
      loadInFlight.current = false;
    }
  }, [applyLiveSync]);

  const load = useCallback(async () => {
    if (loadInFlight.current) return;
    loadInFlight.current = true;
    if (!initialLoadDone.current) setLoading(true);
    try {
      const bot = await api.getMailerLiteBotStatus().catch(() => null);
      const [list, s] = await Promise.all([api.listDrafts(), api.getSettings()]);
      if (bot) setBotStatus((prev) => (botStatusEqual(prev, bot) ? prev : bot));
      setDrafts((prev) => (draftListsEqual(prev, list) ? prev : list));
      setSettings((prev) => (blog20SettingsEqual(prev, s) ? prev : s));
    } catch (err) {
      setError(err.message || "Failed to load drafts");
    } finally {
      initialLoadDone.current = true;
      setLoading(false);
      loadInFlight.current = false;
    }
  }, []);

  const sessionNeedsWatch =
    settings?.mailerlite_session_status &&
    settings.mailerlite_session_status !== "ok";
  const processingDraft =
    drafts.find((d) => d.mailerlite_push_status === "processing") || null;
  const hasProcessingDraft = Boolean(processingDraft);
  const retryDraft =
    [...drafts]
      .filter((d) => d.mailerlite_push_status === "failed")
      .sort((a, b) => b.id - a.id)[0] || null;

  const watchBotNow =
    pushingId != null ||
    hasProcessingDraft ||
    Boolean(sessionNeedsWatch) ||
    Boolean(settings?.mailerlite_bot_waiting_otp) ||
    Boolean(botStatus?.bot_busy) ||
    Boolean(botStatus?.waiting_otp);

  useEffect(() => {
    if (watchBotNow) {
      setPollActive(true);
      return undefined;
    }
    const t = setTimeout(() => setPollActive(false), 12_000);
    return () => clearTimeout(t);
  }, [watchBotNow]);

  useBlog20CombinedPoll(pollActive, applyLiveSync);

  const ghostProcessing =
    hasProcessingDraft &&
    botStatus != null &&
    !botStatus.bot_busy &&
    !botStatus.waiting_otp &&
    botStatus.job?.phase !== "done";

  const botUiActive =
    pollActive ||
    watchBotNow ||
    Boolean(botStatus?.bot_busy) ||
    Boolean(botStatus?.waiting_otp) ||
    Boolean(botStatus?.job) ||
    pushingId != null ||
    hasProcessingDraft;

  const handleBotComplete = useCallback(() => {
    refreshAllQuiet();
  }, [refreshAllQuiet]);

  useEffect(() => {
    if (authLoading) return;
    if (!canViewBlog20) {
      router.replace("/admin");
      return;
    }
    load();
    // Intentionally omit router/load — unstable refs caused infinite refetch loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, canViewBlog20]);

  useEffect(() => {
    const validIds = new Set(drafts.map((d) => d.id));
    setSelectedIds((prev) => {
      const next = new Set([...prev].filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [drafts]);

  const handleSendApproval = async (id) => {
    setApprovingId(id);
    setError("");
    setSuccess("");
    try {
      const res = await api.requestDraftApproval(id);
      const who = (res.recipients || []).join(", ");
      setSuccess(`Approval email sent for draft #${id}${who ? ` to ${who}` : ""}.`);
    } catch (err) {
      setError(err.message || "Failed to send approval email");
    } finally {
      setApprovingId(null);
    }
  };

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectableDrafts = drafts.filter((d) => d.mailerlite_push_status !== "processing");
  const allSelected =
    selectableDrafts.length > 0 &&
    selectableDrafts.every((d) => selectedIds.has(d.id));
  const selectedCount = selectedIds.size;

  const handleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(selectableDrafts.map((d) => d.id)));
  };

  const handleBulkDelete = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;

    const selectedDrafts = drafts.filter((d) => selectedIds.has(d.id));
    const onMailerLite = selectedDrafts.filter(
      (d) => d.mailerlite_push_status === "pushed",
    ).length;
    const ok = window.confirm(
      `Delete ${ids.length} selected draft${ids.length === 1 ? "" : "s"} from Admin?` +
        (onMailerLite
          ? `\n\n${onMailerLite} of them are on MailerLite — those posts will stay on the website.`
          : ""),
    );
    if (!ok) return;

    setBulkDeleting(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.deleteDraftsBulk(ids);
      setSuccess(res.note || `Deleted ${ids.length} drafts.`);
      setSelectedIds(new Set());
      await refreshAllQuiet();
    } catch (err) {
      setError(err.message || "Failed to delete selected drafts");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDelete = async (d) => {
    const onMailerLite = d.mailerlite_push_status === "pushed";
    const ok = window.confirm(
      onMailerLite
        ? `Delete draft #${d.id} from Admin?\n\n"${d.title}"\n\nThis does NOT remove the post from MailerLite — only hides it from this list.`
        : `Delete draft #${d.id}?\n\n"${d.title}"`,
    );
    if (!ok) return;
    setDeletingId(d.id);
    setError("");
    setSuccess("");
    try {
      const res = await api.deleteDraft(d.id);
      setSuccess(res.note || `Draft #${d.id} deleted.`);
      await refreshAllQuiet();
    } catch (err) {
      setError(err.message || "Failed to delete draft");
    } finally {
      setDeletingId(null);
    }
  };

  const handlePush = async (id, publishLive = false) => {
    setPushingId(id);
    setError("");
    setSuccess("");
    try {
      const res = await api.pushDraftToMailerLite(id, { publishLive });
      if (res.accepted) {
        setSuccess(
          res.note ||
            `Push started for draft #${id}. Progress updates below — submit OTP when prompted.`,
        );
      } else {
        setSuccess(
          res.note ||
            (publishLive
              ? `Draft ${id} published live on MailerLite.`
              : `Draft ${id} saved as draft on MailerLite.`),
        );
      }
      setPollActive(true);
      await refreshAllQuiet();
    } catch (err) {
      const msg = err.message || "Push failed";
      if (/504|timed out/i.test(msg)) {
        setSuccess(
          "Request timed out at the proxy, but the bot may still be running. Watch progress below and enter OTP if prompted.",
        );
        setError("");
        setPollActive(true);
        await refreshAllQuiet();
      } else {
        setError(msg);
        setPushingId((pid) => (pid === id ? null : pid));
      }
    }
  };

  useEffect(() => {
    if (pushingId == null) return;
    const d = drafts.find((x) => x.id === pushingId);
    if (
      d &&
      (d.mailerlite_push_status === "processing" ||
        d.mailerlite_push_status === "failed" ||
        d.mailerlite_push_status === "pushed")
    ) {
      setPushingId(null);
    }
  }, [drafts, pushingId]);

  if (authLoading || (loading && !initialLoadDone.current)) {
    return <div className="b20-page"><p>Loading drafts…</p></div>;
  }

  return (
    <div className="b20-page">
      <div className="b20-hero">
        <h1>Bright CRM drafts</h1>
        <p>
          Each time the Blog Agent saves a post, a <strong>new row</strong> is added here — repeated
          tests create duplicates with the same title. Use <strong>Delete</strong> to clean up.
          Deleting only removes the Admin record; posts already on MailerLite stay there.
        </p>
      </div>

      <Blog20BotPanel
        settings={settings}
        botStatus={botStatus}
        canEdit={canEditModule}
        onRefresh={refreshAllQuiet}
        processingDraft={processingDraft}
        retryDraft={retryDraft}
        onStartPush={(id, publishLive) => handlePush(id, publishLive)}
        botUiActive={botUiActive}
        ghostProcessing={ghostProcessing}
        onBotComplete={handleBotComplete}
      />

      {error && <div className="b20-alert err">{error}</div>}
      {success && <div className="b20-alert ok">{success}</div>}

      <div className="b20-card">
        <div className="b20-actions" style={{ marginBottom: "1rem" }}>
          <Link href="/admin/blog-2.0/mailerlite" className="b20-btn b20-btn-secondary">
            Bot settings
          </Link>
          <Link href="/admin/blog-2.0/agent" className="b20-btn b20-btn-secondary">
            Blog Agent
          </Link>
        </div>

        {!drafts.length && <p>No drafts yet. Use Blog Agent to create one.</p>}

        {canEditModule && drafts.length > 0 && (
          <div className="b20-draft-toolbar">
            <label className="b20-draft-select-all">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={handleSelectAll}
                disabled={!selectableDrafts.length || bulkDeleting}
              />
              Select all
            </label>
            {selectedCount > 0 && (
              <button
                type="button"
                className="b20-btn b20-btn-secondary b20-btn-danger"
                disabled={bulkDeleting}
                onClick={handleBulkDelete}
              >
                {bulkDeleting
                  ? "Deleting…"
                  : `Delete selected (${selectedCount})`}
              </button>
            )}
          </div>
        )}

        <ul className="b20-checklist">
          {drafts.map((d) => (
            <li key={d.id}>
              {canEditModule && (
                <input
                  type="checkbox"
                  className="b20-draft-checkbox"
                  checked={selectedIds.has(d.id)}
                  disabled={
                    d.mailerlite_push_status === "processing" || bulkDeleting
                  }
                  onChange={() => toggleSelected(d.id)}
                  aria-label={`Select draft ${d.id}`}
                />
              )}
              <span
                className={`b20-dot ${
                  d.mailerlite_push_status === "pushed"
                    ? "done"
                    : d.mailerlite_push_status === "processing"
                      ? "active"
                      : d.mailerlite_push_status === "failed"
                        ? "failed"
                        : "pending"
                }`}
              />
              <div className="b20-draft-main">
                <strong className="b20-draft-title">{d.title}</strong>
                <div className="b20-draft-meta">
                  #{d.id} · {statusLabel(d)}
                  {newsletterLabel(d) ? ` · ${newsletterLabel(d)}` : ""}
                </div>
                {d.mailerlite_push_status === "failed" && d.mailerlite_push_error && (
                  <details className="b20-push-error">
                    <summary>
                      {shortErrorMessage(d.mailerlite_push_error)}
                    </summary>
                    <pre>{d.mailerlite_push_error}</pre>
                  </details>
                )}
                {d.newsletter_error && (
                  <details className="b20-push-error">
                    <summary>
                      Newsletter: {shortErrorMessage(d.newsletter_error)}
                    </summary>
                    <pre>{d.newsletter_error}</pre>
                  </details>
                )}
              </div>
              {canEditModule && (
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  {d.mailerlite_push_status !== "pushed" && (
                    <>
                      <button
                        type="button"
                        className="b20-btn b20-btn-secondary"
                        disabled={approvingId === d.id}
                        onClick={() => handleSendApproval(d.id)}
                      >
                        {approvingId === d.id ? "Sending…" : "Send approval email"}
                      </button>
                      <button
                        type="button"
                        className="b20-btn b20-btn-secondary"
                        disabled={
                          pushingId === d.id ||
                          d.mailerlite_push_status === "processing"
                        }
                        onClick={() => handlePush(d.id, false)}
                      >
                        {d.mailerlite_push_status === "processing"
                          ? "Pushing…"
                          : pushingId === d.id
                            ? "Working…"
                            : "Save as draft"}
                      </button>
                      {settings?.mailerlite_allow_direct_publish !== false && (
                        <button
                          type="button"
                          className="b20-btn b20-btn-primary"
                          disabled={
                            pushingId === d.id ||
                            d.mailerlite_push_status === "processing"
                          }
                          onClick={() => handlePush(d.id, true)}
                        >
                          {d.mailerlite_push_status === "processing"
                            ? "Pushing…"
                            : pushingId === d.id
                              ? "Working…"
                              : "Publish live"}
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="b20-btn b20-btn-secondary"
                    disabled={deletingId === d.id}
                    onClick={() => handleDelete(d)}
                    style={{ color: "#b91c1c", borderColor: "#fecaca" }}
                  >
                    {deletingId === d.id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
