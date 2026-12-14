"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import * as api from "./services/ecommGuruService";
import "./ecomm-guru.css";

export default function EcommGuruOverviewPage() {
  const router = useRouter();
  const { loading: authLoading, canView } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const canViewModule = canView("ecomm_guru_blogs");

  useEffect(() => {
    if (authLoading) return;
    if (!canViewModule) {
      router.replace("/admin");
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, canViewModule]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getOverview();
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load E-comm Guru Blogs");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="egb-page">
        <p>Loading E-comm Guru Blogs…</p>
      </div>
    );
  }

  if (!canViewModule) return null;

  const checklist = data?.checklist;
  const pct = checklist?.ready_percent ?? 0;

  return (
    <div className="egb-page">
      <div className="egb-hero">
        <h1>E-comm Guru Blogs</h1>
        <p>
          AI blog writing for{" "}
          <strong>www.ecomm-guru.in</strong> — email approval, then publish via
          WordPress REST API. Separate from Tech2Globe Blog and MailerLite Blogs.
        </p>
      </div>

      {error && <div className="egb-alert err">{error}</div>}

      {!data?.public_api_configured && (
        <div className="egb-alert warn">
          Set <code>BACKEND_PUBLIC_URL</code> on the server so approval email links work.
        </div>
      )}

      <div className="egb-grid">
        <div className="egb-card">
          <h2>Setup progress</h2>
          <div className="egb-progress">
            <span style={{ width: `${pct}%` }} />
          </div>
          <p style={{ margin: "0 0 1rem", color: "#64748b", fontSize: "0.9rem" }}>
            {pct}% configured (WordPress credentials, approvers, categories)
          </p>
          <Link href="/admin/ecomm-guru/setup" className="egb-btn egb-btn-primary">
            Open setup checklist
          </Link>
        </div>

        <div className="egb-card">
          <h2>Quick links</h2>
          <div className="egb-actions">
            <Link href="/admin/ecomm-guru/wordpress" className="egb-btn egb-btn-secondary">
              WordPress settings
            </Link>
            <Link href="/admin/ecomm-guru/drafts" className="egb-btn egb-btn-secondary">
              Drafts
            </Link>
            <Link href="/admin/ecomm-guru/site-posts" className="egb-btn egb-btn-secondary">
              Site posts
            </Link>
            <Link href="/admin/ecomm-guru/automations" className="egb-btn egb-btn-secondary">
              Automations (cron)
            </Link>
            <Link href="/admin/ecomm-guru/agent" className="egb-btn egb-btn-secondary">
              Blog Agent
            </Link>
          </div>
        </div>

        <div className="egb-card">
          <h2>Flow</h2>
          <ol style={{ margin: 0, paddingLeft: "1.2rem", lineHeight: 1.7, color: "#475569" }}>
            <li>Optional: daily/weekly cron picks a topic and AI writes a draft</li>
            <li>Approval email → Preview / Save draft / Publish live / Reject</li>
            <li>Backend posts to WordPress when you approve</li>
            <li>Confirmation email with live URL</li>
          </ol>
        </div>
      </div>
    </div>
  );
}