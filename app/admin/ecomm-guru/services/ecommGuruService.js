import { api } from "@/lib/api";

const BASE = "/api/ecomm-guru";
const AGENT = "/api/ecomm-guru/agent";

export async function getOverview() {
  return api.get(`${BASE}/overview`);
}

export async function getChecklist() {
  return api.get(`${BASE}/checklist`);
}

export async function getSettings() {
  const data = await api.get(`${BASE}/settings`);
  return data.settings;
}

export async function saveSettings(payload) {
  const data = await api.put(`${BASE}/settings`, payload);
  return data.settings;
}

export async function testWordPress(payload = {}) {
  return api.post(`${BASE}/wordpress/test`, payload);
}

export async function listDrafts() {
  const data = await api.get(`${BASE}/drafts`);
  return data.drafts || [];
}

export async function getDraft(id) {
  const data = await api.get(`${BASE}/drafts/${id}`);
  return data.draft;
}

export async function deleteDraft(id) {
  return api.delete(`${BASE}/drafts/${id}`);
}

export async function deleteDraftsBulk(ids) {
  return api.post(`${BASE}/drafts/bulk-delete`, { ids });
}

export async function pushDraftToWordPress(id, { publishLive = false } = {}) {
  return api.post(`${BASE}/drafts/${id}/push-wordpress`, {
    publish_live: publishLive,
  });
}

export async function testApprovalEmail(payload = {}) {
  return api.post(`${BASE}/approvals/test-email`, payload);
}

export async function requestDraftApproval(id) {
  return api.post(`${BASE}/drafts/${id}/request-approval`, {});
}

export async function getAgentStatus() {
  return api.get(`${AGENT}/status`);
}

export const getMessages = getAgentMessages;

export async function listAgentThreads() {
  const data = await api.get(`${AGENT}/threads`);
  return data.threads || [];
}

export async function createAgentThread(title) {
  const data = await api.post(`${AGENT}/threads`, { title });
  return data.thread;
}

export async function getAgentMessages(threadId) {
  const data = await api.get(`${AGENT}/threads/${threadId}/messages`);
  return data.messages || [];
}

export async function sendAgentMessage(threadId, message) {
  return api.post(`${AGENT}/threads/${threadId}/messages`, { message });
}

export async function deleteAgentThread(threadId) {
  return api.delete(`${AGENT}/threads/${threadId}`);
}