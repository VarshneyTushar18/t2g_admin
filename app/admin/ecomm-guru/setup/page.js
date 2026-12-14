"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as api from "../services/ecommGuruService";
import "../ecomm-guru.css";

export default function EcommGuruSetupPage() {
  const router = useRouter();
  const { loading: authLoading, canView } = useAuth();
  const [checklist, setChecklist] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!canView("ecomm_guru_blogs")) {
      router.replace("/admin");
      return;
    }
    load();
  }, [authLoading, canView, router]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getChecklist();
      setChecklist(res.checklist);
    } catch (err) {
      setError(err.message || "Failed to load checklist");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="egb-page">
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <div className="egb-page">
      <div className="egb-hero">
        <h1>Setup checklist</h1>
        <p>Before E-comm Guru Blogs goes live on www.ecomm-guru.in</p>
      </div>

      {error && <div className="egb-alert err">{error}</div>}

      <div className="egb-card">
        <h2>Required items ({checklist?.ready_percent ?? 0}% done)</h2>
        <ul className="egb-checklist">
          {(checklist?.items || []).map((item) => (
            <li key={item.id}>
              <span className={`egb-dot ${item.done ? "done" : "pending"}`} />
              <strong>{item.label}</strong>
            </li>
          ))}
        </ul>
      </div>

      <div className="egb-card" style={{ marginTop: "1rem" }}>
        <h2>Steps</h2>
        <ol style={{ margin: 0, paddingLeft: "1.25rem", lineHeight: 1.7, color: "#475569" }}>
          <li>Renew SSL on ecomm-guru.in (hosting)</li>
          <li>WordPress → Users → Application Password for bot user</li>
          <li>Add approver emails + default category IDs in WordPress settings</li>
          <li>Set BACKEND_PUBLIC_URL on t2g-backend for email links</li>
          <li>AI keys in Connect → AI Integrations</li>
        </ol>
        <div className="egb-actions" style={{ marginTop: "1rem" }}>
          <Link href="/admin/ecomm-guru/wordpress" className="egb-btn egb-btn-primary">
            WordPress settings
          </Link>
          <Link href="/admin/ecomm-guru" className="egb-btn egb-btn-secondary">
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  );
}