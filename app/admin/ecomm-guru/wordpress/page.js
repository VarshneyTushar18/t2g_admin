"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as api from "../services/ecommGuruService";
import "../ecomm-guru.css";

const EMPTY = {
  project_name: "Ecommerce Guru",
  site_url: "https://www.ecomm-guru.in",
  client_blog_url: "https://www.ecomm-guru.in",
  wp_username: "admin",
  wp_app_password: "",
  default_category_ids: "1",
  wordpress_allow_direct_publish: true,
  wordpress_auto_push_after_approve: true,
  approval_emails: "",
  notes: "",
};

export default function EcommGuruWordPressPage() {
  const router = useRouter();
  const { loading: authLoading, canView, canEdit, isReadOnly } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingApproval, setTestingApproval] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canEditModule = canEdit("ecomm_guru_blogs") && !isReadOnly("ecomm_guru_blogs");

  useEffect(() => {
    if (authLoading) return;
    if (!canView("ecomm_guru_blogs")) {
      router.replace("/admin");
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, canView]);

  const applySettings = (s) => {
    setMeta(s);
    setForm({
      ...EMPTY,
      project_name: s.project_name || EMPTY.project_name,
      site_url: s.site_url || EMPTY.site_url,
      client_blog_url: s.client_blog_url || EMPTY.client_blog_url,
      wp_username: s.wp_username || EMPTY.wp_username,
      default_category_ids: (s.default_category_ids || [1]).join(", "),
      wordpress_allow_direct_publish: s.wordpress_allow_direct_publish !== false,
      wordpress_auto_push_after_approve: s.wordpress_auto_push_after_approve !== false,
      approval_emails: (s.approval_emails || []).join(", "),
      notes: s.notes || "",
    });
  };

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const s = await api.getSettings();
      applySettings(s);
    } catch (err) {
      setError(err.message || "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  const onSave = async (e) => {
    e.preventDefault();
    if (!canEditModule) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const categoryIds = String(form.default_category_ids || "")
        .split(/[,;\s]+/)
        .map((n) => Number(n))
        .filter((n) => n > 0);
      const payload = {
        ...form,
        default_category_ids: categoryIds.length ? categoryIds : [1],
        approval_emails: String(form.approval_emails || "")
          .split(/[,;\n]/)
          .map((x) => x.trim())
          .filter(Boolean),
      };
      if (form.wp_app_password?.trim()) {
        payload.wp_app_password = form.wp_app_password.trim();
      } else {
        delete payload.wp_app_password;
      }
      const s = await api.saveSettings(payload);
      applySettings(s);
      setSuccess("Settings saved.");
      setForm((f) => ({ ...f, wp_app_password: "" }));
    } catch (err) {
      setError(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const onTestWp = async () => {
    setTesting(true);
    setError("");
    try {
      const res = await api.testWordPress({
        site_url: form.site_url,
        wp_username: form.wp_username,
        wp_app_password: form.wp_app_password || undefined,
      });
      if (res.ok) setSuccess(res.message || "WordPress connection OK");
      else setError(res.message || "Connection failed");
    } catch (err) {
      setError(err.message || "Test failed");
    } finally {
      setTesting(false);
    }
  };

  const onTestApproval = async () => {
    setTestingApproval(true);
    setError("");
    try {
      await api.testApprovalEmail({
        approval_emails: String(form.approval_emails || "")
          .split(/[,;\n]/)
          .map((x) => x.trim())
          .filter(Boolean),
      });
      setSuccess("Test approval email sent.");
    } catch (err) {
      setError(err.message || "Failed to send test email");
    } finally {
      setTestingApproval(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="egb-page">
        <p>Loading WordPress settings…</p>
      </div>
    );
  }

  return (
    <div className="egb-page">
      <div className="egb-hero">
        <h1>WordPress — ecomm-guru.in</h1>
        <p>
          Application Password auth for REST API. Never paste passwords in chat — save here only.
          {meta?.has_wp_app_password && (
            <span> Stored password hint: {meta.wp_app_password_hint}</span>
          )}
        </p>
        <Link href="/admin/ecomm-guru" className="egb-hero-link">
          ← Overview
        </Link>
      </div>

      {error && <div className="egb-alert err">{error}</div>}
      {success && <div className="egb-alert ok">{success}</div>}

      <form className="egb-form" onSubmit={onSave}>
        <label>
          Site URL
          <input
            value={form.site_url}
            onChange={(e) => setForm({ ...form, site_url: e.target.value })}
            disabled={!canEditModule}
          />
        </label>
        <label>
          Blog base URL (for emails)
          <input
            value={form.client_blog_url}
            onChange={(e) => setForm({ ...form, client_blog_url: e.target.value })}
            disabled={!canEditModule}
          />
        </label>
        <label>
          WordPress username
          <input
            value={form.wp_username}
            onChange={(e) => setForm({ ...form, wp_username: e.target.value })}
            disabled={!canEditModule}
          />
        </label>
        <label>
          Application Password (leave blank to keep current)
          <input
            type="password"
            autoComplete="new-password"
            value={form.wp_app_password}
            onChange={(e) => setForm({ ...form, wp_app_password: e.target.value })}
            disabled={!canEditModule}
            placeholder="xxxx xxxx xxxx xxxx xxxx xxxx"
          />
        </label>
        <label>
          Default category IDs (comma-separated)
          <input
            value={form.default_category_ids}
            onChange={(e) => setForm({ ...form, default_category_ids: e.target.value })}
            disabled={!canEditModule}
            placeholder="1, 544"
          />
        </label>
        <label>
          Approval emails (comma-separated)
          <textarea
            rows={2}
            value={form.approval_emails}
            onChange={(e) => setForm({ ...form, approval_emails: e.target.value })}
            disabled={!canEditModule}
          />
        </label>
        <label className="egb-check">
          <input
            type="checkbox"
            checked={form.wordpress_allow_direct_publish}
            onChange={(e) =>
              setForm({ ...form, wordpress_allow_direct_publish: e.target.checked })
            }
            disabled={!canEditModule}
          />
          Allow &quot;Publish live&quot; button in approval emails
        </label>
        <label className="egb-check">
          <input
            type="checkbox"
            checked={form.wordpress_auto_push_after_approve}
            onChange={(e) =>
              setForm({ ...form, wordpress_auto_push_after_approve: e.target.checked })
            }
            disabled={!canEditModule}
          />
          Auto-push when no approvers configured (agent save)
        </label>
        <label>
          Notes
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            disabled={!canEditModule}
          />
        </label>

        <div className="egb-actions">
          {canEditModule && (
            <button type="submit" className="egb-btn egb-btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save settings"}
            </button>
          )}
          <button
            type="button"
            className="egb-btn egb-btn-secondary"
            onClick={onTestWp}
            disabled={testing}
          >
            {testing ? "Testing…" : "Test WordPress connection"}
          </button>
          <button
            type="button"
            className="egb-btn egb-btn-secondary"
            onClick={onTestApproval}
            disabled={testingApproval}
          >
            {testingApproval ? "Sending…" : "Send test approval email"}
          </button>
          <Link href="/admin/ecomm-guru/drafts" className="egb-btn egb-btn-secondary">
            Drafts
          </Link>
        </div>
      </form>
    </div>
  );
}