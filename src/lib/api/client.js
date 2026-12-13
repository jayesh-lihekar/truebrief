// Long enough for AI_TIMEOUT_MS on hosts that allow it; the server always
// answers (with a rules-only fallback) before its own limit.
export const REQUEST_TIMEOUT_MS = 30000;

async function requestJson(url, options = {}) {
  const { timeoutMs = REQUEST_TIMEOUT_MS, json = true, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: json
        ? { "Content-Type": "application/json", ...(fetchOptions.headers || {}) }
        : fetchOptions.headers,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The server took too long to respond. Please try again.");
    }
    throw new Error("Could not connect to the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      `Request failed with status ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    error.details = payload?.details;
    throw error;
  }

  return payload;
}

export function analyzeRequest(requestText, options = {}) {
  return requestJson("/api/analyze", {
    method: "POST",
    body: JSON.stringify({
      requestText,
      useAI: options.useAI === true,
    }),
  });
}

export function submitReply(payload) {
  return requestJson("/api/reply", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function confirmReply(payload) {
  return requestJson("/api/reply/confirm", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function extractFile(file) {
  const body = new FormData();
  body.append("file", file);
  return requestJson("/api/extract", { method: "POST", body, json: false });
}

export async function getHealth() {
  try {
    return await requestJson("/api/health", { method: "GET", timeoutMs: 8000 });
  } catch {
    return { ok: false, aiConfigured: false };
  }
}
