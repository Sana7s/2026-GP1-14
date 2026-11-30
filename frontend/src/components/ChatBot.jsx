/* =====================================================================
   BurnCare — ChatBot.jsx
   ---------------------------------------------------------------------
   A round chat button fixed at the bottom-left of the Home page.
   Clicking it opens a small chat window.

   Each question is sent to the Flask server (POST /api/chat, see
   backend/chat.py), which asks the AI model and returns the reply.
   ===================================================================== */

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const WELCOME =
  "Hi! I'm the BurnCare assistant. I can explain how the site works. I can't diagnose burns or replace a doctor.";

// The chatbot ends a reply with this when the user asks to do an assessment.
const ASSESSMENT_MARKER = "[START_ASSESSMENT]";

// Quick questions shown under the welcome message.
const SUGGESTIONS = ["How does it work?", "Is it free?", "Emergency"];

// Sends one question (plus the earlier messages) to the server
// and returns the reply text.
// usePersonalContext only asks the server to add the patient's own data;
// the server decides what to add, from the login session.
async function getReply(text, history, usePersonalContext) {
  let res;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history, usePersonalContext }),
    });
  } catch {
    throw new Error("Can't reach the server. Please try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data.reply;
}

// personal = true on the signed-in patient's pages: shows the
// "Use my latest assessment" switch (off until the patient turns it on).
function ChatBot({ personal = false }) {
  const [open, setOpen] = useState(false);
  const [usePersonal, setUsePersonal] = useState(false);
  // null = still checking; true/false = whether the patient has any assessment.
  const [hasAssessment, setHasAssessment] = useState(null);
  const [messages, setMessages] = useState([{ from: "bot", text: WELCOME }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  // The patient can turn "Use my latest assessment" on at any time. Once a
  // message has been sent with it on, turning it off needs a new chat,
  // because the earlier answers in this chat already used the assessment.
  const [personalUsed, setPersonalUsed] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  // Patients only: check once, when the chat is first opened, whether there
  // is an assessment the chatbot could use.
  useEffect(() => {
    if (!personal || !open || hasAssessment !== null) return;
    fetch("/api/assessments/mine")
      .then((response) => (response.ok ? response.json() : { assessments: [] }))
      .then((data) => setHasAssessment((data.assessments || []).length > 0))
      .catch(() => setHasAssessment(false));
  }, [personal, open, hasAssessment]);

  // Where "Start an assessment" goes: the patient form, or the guest form.
  const assessmentPath = personal ? "/patient/assessment" : "/guest";

  function startNewChat() {
    setMessages([{ from: "bot", text: WELCOME }]);
    setInput("");
    setPersonalUsed(false);
  }

  function handleSwitch(on) {
    if (on) {
      setUsePersonal(true);
    } else if (personalUsed) {
      setConfirmOff(true); // ask first: turning it off starts a new chat
    } else {
      setUsePersonal(false);
    }
  }

  function turnOffInNewChat() {
    startNewChat();
    setUsePersonal(false);
    setConfirmOff(false);
  }
  const listRef = useRef(null);

  // Keep the newest message in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, busy, open]);

  async function send(text) {
    const message = text.trim();
    if (!message || busy) return;

    // Earlier messages (without the welcome text) so follow-ups make sense.
    const history = messages.slice(1).map((m) => ({
      role: m.from === "user" ? "user" : "assistant",
      text: m.text,
    }));

    setMessages((current) => [...current, { from: "user", text: message }]);
    setInput("");
    setBusy(true);

    let reply;
    try {
      if (personal && usePersonal) setPersonalUsed(true);
      reply = await getReply(message, history, personal && usePersonal);
    } catch (error) {
      reply = error.message || "Something went wrong. Please try again.";
      
    }

    setMessages((current) => [...current, { from: "bot", text: reply }]);
    setBusy(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    send(input);
  }

  return (
    <>
      {open && (
        <section className="cb-panel" role="dialog" aria-label="BurnCare assistant">
          <header className="cb-header">
            <div>
              <h2>BurnCare assistant</h2>
              <p>Not a replacement for a doctor</p>
            </div>
            <button className="cb-close" type="button" onClick={() => setOpen(false)} aria-label="Close chat">
              ×
            </button>
          </header>

          <div className="cb-messages" ref={listRef} aria-live="polite">
            {messages.map((message, index) => {
              // The chatbot adds [START_ASSESSMENT] when the user asks to do an
              // assessment; it is shown as a link instead of as text.
              const showLink = message.from === "bot" && message.text.includes(ASSESSMENT_MARKER);
              const text = message.text.replaceAll(ASSESSMENT_MARKER, "").trim();
              return (
                <div className={`cb-msg ${message.from === "user" ? "cb-user" : "cb-bot"}`} key={index}>
                  <p>{text}</p>
                  {showLink && (
                    <Link className="cb-link" to={assessmentPath}>
                      Start an assessment
                    </Link>
                  )}
                </div>
              );
            })}
            {busy && <p className="cb-msg cb-bot cb-typing">…</p>}
          </div>

          {messages.length === 1 && (
            <div className="cb-chips">
              {SUGGESTIONS.map((suggestion) => (
                <button className="cb-chip" type="button" key={suggestion} onClick={() => send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {personal && (
            <div className="cb-personal">
              {confirmOff ? (
                <div className="cb-confirm">
                  <span>
                    Turning this off starts a new chat, because this conversation has already used your assessment.
                  </span>
                  <div className="cb-confirm-buttons">
                    <button type="button" className="cb-new-chat" onClick={turnOffInNewChat}>
                      Start new chat
                    </button>
                    <button type="button" className="cb-cancel" onClick={() => setConfirmOff(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={usePersonal}
                    disabled={busy || !hasAssessment}
                    onChange={(event) => handleSwitch(event.target.checked)}
                  />
                  <span>
                    Use my latest assessment
                    <small>
                      {hasAssessment === false
                        ? "You have no assessments yet."
                        : "Your result, burn details, conditions and recent recovery notes are shared with the AI service to tailor answers. Your name and contact details are never shared."}
                    </small>
                  </span>
                </label>
              )}
            </div>
          )}

          <form className="cb-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your question"
              aria-label="Your question"
            />
            <button className="button button-primary button-small" type="submit" disabled={busy}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        className="cb-launcher"
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? "Close chat" : "Open chat"}
        aria-expanded={open}
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path
              d="M4 5.5A2.5 2.5 0 016.5 3h11A2.5 2.5 0 0120 5.5v8a2.5 2.5 0 01-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 014 13.5v-8z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
    </>
  );
}

export default ChatBot;