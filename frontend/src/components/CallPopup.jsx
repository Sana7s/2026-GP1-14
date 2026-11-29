/* =====================================================================
   BurnCare — components/CallPopup.jsx
   ---------------------------------------------------------------------
   The "Urgent: call 997 now" pop-up. It opens when an emergency question
   is answered "Yes" or "Not sure", on the guest assessment
   (GuestPage.jsx) and the patient assessment (PatientEntry.jsx).
   An urgent message only: it does not place a call.
   Styles: ".call-overlay" and ".call-dialog" in styles.css.
   ===================================================================== */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

function CallPopup({ onClose }) {
  const closeRef = useRef(null);

  // Put keyboard focus on the pop-up, and close it with the Esc key.
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // createPortal places the pop-up directly inside <body>, so it covers the
  // whole screen (including the top bar) instead of only the page area.
  return createPortal(
    <div className="call-overlay" onClick={onClose}>
      <div
        className="call-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="call-title"
        aria-describedby="call-text"
        onClick={(e) => e.stopPropagation()} // clicks inside don't close it
      >
        {/* Round coral "!" warning icon */}
        <span className="call-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28">
            <path d="M12 6v8M12 18v.01" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
        <h2 id="call-title">Urgent: call 997 now</h2>
        <p id="call-text">
          Your answer suggests a possible emergency. Please call the Saudi Red Crescent on <strong>997</strong> right
          away. You can keep filling in the assessment while you wait for help.
        </p>
        {/* Closes the message and returns to the questions. */}
        <button ref={closeRef} type="button" className="button button-primary call-button" onClick={onClose}>
          I understand, continue
        </button>
      </div>
    </div>,
    document.body
  );
}

export default CallPopup;