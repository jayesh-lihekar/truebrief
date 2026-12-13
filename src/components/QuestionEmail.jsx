"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildEmailDraft,
  buildGmailLink,
  buildMailtoLink,
} from "../shared/email-draft.js";

const SENDER_KEY = "truebrief.sender";

const inputClass =
  "h-9 w-full rounded-[8px] border border-[var(--tb-border)] bg-[var(--tb-surface)] px-2.5 text-[13px] text-[var(--tb-ink)] focus:border-[var(--tb-forest)] focus:outline-none";
const buttonClass =
  "inline-flex h-9 items-center rounded-[8px] border border-[var(--tb-border)] px-3 text-[12.5px] font-medium text-[var(--tb-ink)] hover:border-[var(--tb-forest)]";

function loadSender() {
  try {
    return JSON.parse(window.localStorage.getItem(SENDER_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

/**
 * Writes an editable email draft that asks the open questions. Nothing is
 * sent from TrueBrief: the user opens the draft in their own email app.
 */
export default function QuestionEmail({ analysis, questions, onMarkSent }) {
  const [sender, setSender] = useState({ name: "", company: "", phone: "", email: "" });
  const [recipient, setRecipient] = useState({ name: "", email: "" });
  const [tone, setTone] = useState("formal");
  const [edited, setEdited] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    // localStorage is only available in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSender((current) => ({ ...current, ...loadSender() }));
  }, []);

  const draft = useMemo(
    () =>
      buildEmailDraft({
        analysis,
        questions,
        sender,
        recipientName: recipient.name,
        tone,
      }),
    [analysis, questions, sender, recipient.name, tone]
  );
  const body = edited ?? draft.body;

  function updateSender(field, value) {
    const next = { ...sender, [field]: value };
    setSender(next);
    setEdited(null);
    try {
      window.localStorage.setItem(SENDER_KEY, JSON.stringify(next));
    } catch {
      // Saving is optional.
    }
  }

  function markSent(text) {
    onMarkSent?.(questions.slice(0, draft.includedCount).map((q) => q.questionId));
    setMessage(text);
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${body}`);
      markSent("Draft copied. Paste it into your email and send it.");
    } catch {
      setMessage("Could not copy. Select the text and copy it yourself.");
    }
  }

  function openEmailApp(link) {
    if (!link) {
      setMessage("This draft is too long for your email app. Use Copy draft instead.");
      return;
    }
    // Same-tab navigation hands mailto links to the email app reliably;
    // a new tab is often blocked or left empty.
    window.location.href = link;
    markSent("Opening your email app… Nothing opened? Use Copy draft and paste it into your email.");
  }

  if (!questions.length) return null;

  const mail = { to: recipient.email, subject: draft.subject, body };

  return (
    <section
      data-testid="question-email"
      className="rounded-[12px] border border-[var(--tb-border)] bg-[var(--tb-surface-pure)] p-4"
    >
      <h3 className="font-serif text-[16.5px] font-semibold text-[var(--tb-ink)]">
        Email draft
      </h3>
      <p className="mt-0.5 text-[12px] text-[var(--tb-ink-secondary)]">
        TrueBrief writes the email. You review it and send it from your own email.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input aria-label="Recipient name" placeholder="Recipient name (optional)" value={recipient.name} onChange={(e) => { setRecipient({ ...recipient, name: e.target.value }); setEdited(null); }} className={inputClass} />
        <input aria-label="Recipient email" type="email" placeholder="Recipient email (optional)" value={recipient.email} onChange={(e) => setRecipient({ ...recipient, email: e.target.value })} className={inputClass} />
        <input aria-label="Your name" placeholder="Your name" value={sender.name} onChange={(e) => updateSender("name", e.target.value)} className={inputClass} />
        <input aria-label="Company or agency" placeholder="Company / agency" value={sender.company} onChange={(e) => updateSender("company", e.target.value)} className={inputClass} />
        <input aria-label="Phone or WhatsApp" placeholder="Phone / WhatsApp" value={sender.phone} onChange={(e) => updateSender("phone", e.target.value)} className={inputClass} />
        <input aria-label="Your email" type="email" placeholder="Your email" value={sender.email} onChange={(e) => updateSender("email", e.target.value)} className={inputClass} />
      </div>
      <p className="mt-1 text-[11px] text-[var(--tb-ink-muted)]">
        Your details are saved in this browser only.
      </p>

      <div className="mt-3 flex items-center gap-2 text-[12.5px]">
        <label htmlFor="email-tone" className="text-[var(--tb-ink-secondary)]">Tone</label>
        <select id="email-tone" value={tone} onChange={(e) => { setTone(e.target.value); setEdited(null); }} className={`${inputClass} w-auto`}>
          <option value="formal">Formal</option>
          <option value="friendly">Friendly</option>
        </select>
      </div>

      <p className="mt-3 text-[12px] font-medium text-[var(--tb-ink-secondary)]">
        Subject: <span className="text-[var(--tb-ink)]">{draft.subject}</span>
      </p>
      <textarea
        aria-label="Email draft"
        value={body}
        onChange={(e) => setEdited(e.target.value)}
        rows={12}
        className="mt-1.5 w-full rounded-[10px] border border-[var(--tb-border)] bg-[var(--tb-surface)] p-3 text-[13px] leading-[1.5] text-[var(--tb-ink)] focus:border-[var(--tb-forest)] focus:outline-none"
      />

      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => openEmailApp(buildMailtoLink(mail))}>
          Open in email app
        </button>
        <a
          href={buildGmailLink(mail)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass}
          onClick={() => markSent("Draft opened in Gmail. Send it from there.")}
        >
          Open in Gmail
        </a>
        <button type="button" className={buttonClass} onClick={copyDraft}>
          Copy draft
        </button>
      </div>
      {message ? (
        <p role="status" className="mt-2 text-[12.5px] text-[var(--tb-confirmed-ink)]">{message}</p>
      ) : null}
    </section>
  );
}
