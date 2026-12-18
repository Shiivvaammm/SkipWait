const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  daily_pin: string | null;
  created_at: string;
}

export interface TokenItem {
  id: string;
  organization_id: string;
  queue_id: string;
  token_number: number;
  display_code: string;
  customer_name: string;
  customer_email: string | null;
  status: "waiting" | "called" | "serving" | "completed" | "skipped" | "cancelled";
  created_at: string;
  called_at: string | null;
  completed_at: string | null;
}

async function authFetch(path: string, accessToken: string, options: RequestInit = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export function getMyOrganizations(accessToken: string): Promise<Organization[]> {
  return authFetch("/api/orgs/mine", accessToken);
}

export function createOrganization(
  accessToken: string,
  payload: { name: string; slug: string; daily_pin?: string | null }
): Promise<Organization> {
  return authFetch("/api/orgs", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getQueueTokens(accessToken: string, queueId: string): Promise<TokenItem[]> {
  return authFetch(`/api/queues/${queueId}/tokens`, accessToken);
}

export function callNextToken(accessToken: string, queueId: string) {
  return authFetch(`/api/queues/${queueId}/call-next`, accessToken, {
    method: "POST",
  });
}

export function updateTokenStatus(
  accessToken: string,
  tokenId: string,
  newStatus: TokenItem["status"]
): Promise<TokenItem> {
  return authFetch(
    `/api/queues/tokens/${tokenId}/status?new_status=${encodeURIComponent(newStatus)}`,
    accessToken,
    { method: "POST" }
  );
}

export function toggleQueueActive(accessToken: string, queueId: string) {
  return authFetch(`/api/queues/${queueId}/toggle`, accessToken, {
    method: "PATCH",
  });
}

export interface QueueStats {
  served_count: number;
  waiting_count: number;
  skipped_count: number;
  avg_service_mins: number;
}

export function getQueueStats(accessToken: string, queueId: string): Promise<QueueStats> {
  return authFetch(`/api/queues/${queueId}/stats`, accessToken);
}