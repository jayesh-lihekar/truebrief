async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    throw new Error(error?.message || "Could not connect to the server.");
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

