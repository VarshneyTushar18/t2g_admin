"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import * as agentApi from "../services/ecommGuruService";
import Blog20RevealText from "../components/Blog20RevealText";
import Blog20ThinkingDots from "../components/Blog20ThinkingDots";
import "../ecomm-guru.css";

export default function EcommGuruAgentPage() {
  const router = useRouter();
  const { loading: authLoading, canView } = useAuth();
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agentReady, setAgentReady] = useState(null);
  const [deletingThreadId, setDeletingThreadId] = useState(null);
  const [revealMessageId, setRevealMessageId] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const isNewChat = activeThreadId == null;

  useEffect(() => {
    if (authLoading) return;
    if (!canView("ecomm_guru_blogs")) {
      router.replace("/admin");
      return;
    }
    init();
  }, [authLoading, canView, router]);

  const init = async () => {
    setLoading(true);
    setError("");
    try {
      const status = await agentApi.getAgentStatus();
      setAgentReady(status?.configured);
      const list = await agentApi.listThreads();
      setThreads(list);
      setActiveThreadId(null);
      setMessages([]);
    } catch (err) {
      setError(err.message || "Failed to load agent");
    } finally {
      setLoading(false);
    }
  };

  const refreshThreads = async () => {
    try {
      const list = await agentApi.listThreads();
      setThreads(list);
    } catch {
      /* ignore */
    }
  };

  const selectThread = useCallback(async (threadId) => {
    setActiveThreadId(threadId);
    setRevealMessageId(null);
    setError("");
    try {
      const msgs = await agentApi.getMessages(threadId);
      setMessages(msgs);
    } catch (err) {
      setError(err.message || "Failed to load messages");
    }
  }, []);

  const newChat = () => {
    setError("");
    setActiveThreadId(null);
    setMessages([]);
    setRevealMessageId(null);
    setInput("");
    inputRef.current?.focus();
  };

  const deleteThread = async (thread) => {
    const title = (thread.title || "Untitled chat").slice(0, 60);
    const ok = window.confirm(`Delete this chat?\n\n"${title}"`);
    if (!ok) return;

    setDeletingThreadId(thread.id);
    setError("");
    try {
      await agentApi.deleteThread(thread.id);
      setThreads((prev) => prev.filter((t) => t.id !== thread.id));
      if (activeThreadId === thread.id) {
        newChat();
      }
    } catch (err) {
      setError(err.message || "Failed to delete chat");
    } finally {
      setDeletingThreadId(null);
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      let threadId = activeThreadId;
      if (!threadId) {
        const thread = await agentApi.createThread();
        threadId = thread.id;
        setActiveThreadId(threadId);
        setThreads((prev) => [thread, ...prev]);
      }
      setInput("");
      setMessages((prev) => [
        ...prev,
        { id: `local-${Date.now()}`, role: "user", content: text },
      ]);
      await agentApi.sendMessage(threadId, text);
      const msgs = await agentApi.getMessages(threadId);
      setMessages(msgs);
      const lastAssistant = [...msgs].reverse().find((m) => m.role === "assistant");
      if (lastAssistant?.id) {
        setRevealMessageId(lastAssistant.id);
      }
      await refreshThreads();
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Send failed");
      if (activeThreadId) {
        try {
          const msgs = await agentApi.getMessages(activeThreadId);
          setMessages(msgs);
        } catch {
          /* ignore */
        }
      }
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  if (authLoading || loading) {
    return <div className="egb-page"><p>Loading Blog Agent…</p></div>;
  }

  return (
    <div className="egb-page egb-page-agent">
      <div className="egb-hero">
        <h1>Blog Agent</h1>
        <p>
          Bright CRM only — posts are written for the client MailerLite site (
          <a
            href="https://preview.mailerlite.io/preview/2583138/sites/196949098888169226/"
            target="_blank"
            rel="noreferrer"
          >
            preview site
          </a>
          ). Describe a topic; the agent matches site voice and saves a draft (approval email if
          configured).
        </p>
      </div>

      {agentReady === false && (
        <div className="egb-alert err">
          AI not configured. Ask super admin to set API keys in Connect → AI Integrations.
        </div>
      )}
      {error && <div className="egb-alert err">{error}</div>}

      <div className="egb-agent-wrap">
        <div className="egb-thread-list">
          <button
            type="button"
            className={`egb-btn egb-btn-primary egb-new-chat-btn${isNewChat ? " active" : ""}`}
            onClick={newChat}
          >
            New chat
          </button>
          <div className="egb-thread-scroll">
            {threads.map((t) => (
              <div
                key={t.id}
                className={`egb-thread-row${t.id === activeThreadId ? " active" : ""}`}
              >
                <button
                  type="button"
                  className="egb-thread-item"
                  onClick={() => selectThread(t.id)}
                  disabled={deletingThreadId === t.id}
                >
                  {(t.title || "Untitled chat").slice(0, 48)}
                </button>
                <button
                  type="button"
                  className="egb-thread-delete"
                  title="Delete chat"
                  aria-label={`Delete chat ${t.title || "Untitled"}`}
                  disabled={deletingThreadId === t.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteThread(t);
                  }}
                >
                  {deletingThreadId === t.id ? "…" : "×"}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="egb-chat">
          <div className="egb-messages">
            {messages.length === 0 && (
              <div className="egb-chat-welcome">
                <h2>What blog should I write?</h2>
                <p>
                  Give a topic in one message. I&apos;ll write a full post in the same style as the
                  articles already on the Bright CRM blog (construction CRM, ~800–1200 words,
                  clear sections), save the draft, and send approval email if configured.
                </p>
                <div className="egb-chat-suggestions">
                  {[
                    "Write about reducing missed quotation follow-ups for construction SMBs",
                    "Draft: How centralized client management helps general contractors",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className="egb-chat-suggestion"
                      onClick={() => setInput(sample)}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`egb-msg ${m.role}`}>
                {m.role === "assistant" ? (
                  <Blog20RevealText
                    text={m.content || ""}
                    animate={m.id === revealMessageId}
                    onProgress={() =>
                      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
                    }
                  />
                ) : (
                  m.content
                )}
              </div>
            ))}
            {sending && (
              <div className="egb-msg assistant egb-msg-pending">
                <Blog20ThinkingDots />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="egb-composer-shell">
            <div className="egb-composer">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe the blog you want…"
                rows={1}
                aria-label="Message Blog Agent"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button
                type="button"
                className="egb-composer-send"
                onClick={send}
                disabled={sending || !input.trim()}
                aria-label={sending ? "Sending" : "Send message"}
              >
                {sending ? (
                  <span className="egb-composer-spinner" aria-hidden />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path
                      d="M12 19V5M12 5L5 12M12 5L19 12"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
            <p className="egb-composer-hint">Enter to send · Shift+Enter for new line</p>
          </div>
        </div>
      </div>
    </div>
  );
}
