const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface PublicQueue {
  id: string;
  name: string;
  prefix: string;
  is_active: boolean;
  default_wait_mins: number;
}

export interface PublicOrgResponse {
  organization: {
    id: string;
    name: string;
    slug: string;
    requires_pin: boolean;
  };
  queues: PublicQueue[];
}

export interface TokenStatusView {
  token_id: string;
  display_code: string;
  status: "waiting" | "called" | "serving" | "completed" | "skipped" | "cancelled";
  people_ahead: number;
  estimated_wait_mins: number;
  now_serving: string | null;
}

export async function getPublicOrgInfo(slug: string): Promise<PublicOrgResponse> {
  const res = await fetch(`${API_URL}/api/public/q/${slug}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Business not found");
  }
  return res.json();
}

export async function joinQueue(
  slug: string,
  payload: {
    customer_name: string;
    customer_email?: string;
    pin?: string;
    queue_id?: string;
  }
) {
  const url = new URL(`${API_URL}/api/public/q/${slug}/join`);
  if (payload.queue_id) {
    url.searchParams.set("queue_id", payload.queue_id);
  }

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer_name: payload.customer_name,
      customer_email: payload.customer_email || null,
      pin: payload.pin || null,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Could not join queue");
  }
  return res.json();
}

export async function getTokenStatus(tokenId: string): Promise<TokenStatusView> {
  const res = await fetch(`${API_URL}/api/public/tokens/${tokenId}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Token not found");
  }
  return res.json();
}