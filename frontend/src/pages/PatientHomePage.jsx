/* =====================================================================
   BurnCare — pages/PatientHomePage.jsx
   ---------------------------------------------------------------------
   The patient's home page (/patient). Same sections, in the same order,
   as the wireframe:
     1. Welcome + "Check a new burn" (Start assessment)
     2. My reports            |  3. Recovery tracking
     4. Wound-care chat
     5. First aid for a new burn
   Where the information comes from:
     - name           → the signed-in account (from PatientTopBar)
     - My reports     → Flask, GET /api/assessments/mine (database)
     - Recovery tracking → the latest recovery note (GET /api/recovery) and
       "Add today's note": a short note saved from this card
       (POST /api/recovery), linked to the newest report. The full form
       with photo and symptoms is on the Recovery page (TrackRecovery.jsx).
     - Wound-care chat → SPRINT 2. The card keeps its place and layout.
   Styles: section "10. PATIENT PAGES" in styles.css.
   ===================================================================== */

import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Chevron } from "../components/Chevron.jsx";
import { api } from "../api.js";
import { showPopup } from "../components/PopupNotifications.jsx";
import { RESULT_LEVELS } from "../patientData.js";

const REPORTS_SHOWN = 3; // newest reports on the home page; "See all" shows the rest

// "23 Oct 2026, 14:40" (from Flask) → "23 Oct 2026"
const dayOnly = (text) => String(text || "").split(",")[0];

const NOTE_MAX = 500; // longest recovery note, in characters

// Today's date as "2026-11-29", in the patient's own time zone.
const todayIso = () => new Date().toLocaleDateString("en-CA");

// "2026-11-29" → "29 Nov 2026"
const niceDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });



function PatientHomePage() {
  const { account } = useOutletContext(); // the signed-in patient (PatientTopBar)
  const firstName = account.fullName.trim().split(/\s+/)[0];

  // null = still loading, "error" = couldn't load, otherwise the list from Flask.
  const [reports, setReports] = useState(null);

  // Recovery notes: the newest saved note, and the "Add today's note" box.
  const [latestNote, setLatestNote] = useState(null); // { date, notes } or null
  const [photos, setPhotos] = useState({ first: null, latest: null }); // entries with a photo
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Load this patient's reports from the database once.
  useEffect(() => {
    let isCurrent = true;
    api("/api/assessments/mine")
      .then((data) => {
        if (isCurrent) setReports(data.assessments ?? []);
      })
      .catch(() => {
        if (isCurrent) setReports("error");
      });
    // The newest recovery entry that has a note (the list is newest first).
    api("/api/recovery")
      .then((entries) => {
        const list = Array.isArray(entries) ? entries : [];
        const withNote = list.find((entry) => entry.notes?.trim());
        const withPhoto = list.filter((entry) => entry.imageName);
        if (isCurrent) {
          setLatestNote(withNote ?? null);
          setPhotos({ first: withPhoto[withPhoto.length - 1] ?? null, latest: withPhoto[0] ?? null });
        }
      })
      .catch(() => {}); // no note shown; the rest of the page still works
    return () => {
      isCurrent = false;
    };
  }, []);

  // A recovery note belongs to a burn, so it is linked to the newest report.
  const newestReport = Array.isArray(reports) && reports.length > 0 ? reports[0] : null;

  const closeNote = () => {
    setNoteOpen(false);
    setNoteText("");
  };

  const saveNote = async (event) => {
    event.preventDefault();
    const text = noteText.trim();
    if (!text) {
      showPopup("Please write your note first.", "warning");
      return;
    }
    if (!newestReport || savingNote) return;

    const form = new FormData();
    form.append("date", todayIso());
    form.append("reportCode", newestReport.id);
    form.append("notes", text);
    form.append("hasFever", "No");
    form.append("increasingRedness", "No");

    setSavingNote(true);
    try {
      const saved = await api("/api/recovery", { method: "POST", form });
      setLatestNote({ date: saved.date, notes: saved.notes });
      closeNote();
      showPopup("Today's note is saved.");
    } catch (problem) {
      showPopup(problem.message, "error");
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="patient-home">
      <div className="patient-page">
      {/* ===== 1. Check a new burn ===== */}
      <section className="patient-card patient-hero" aria-labelledby="hero-title">
        <div className="patient-hero-copy">
          <p className="patient-welcome">Welcome back, {firstName}</p>
          <h1 id="hero-title">Check a new burn</h1>
          <p className="patient-hero-text">
            Answer a few questions, mark the burn on a body map and add one photo. BurnCare tells you whether it
            needs a burn unit, a nearby clinic or hospital, or only first aid at home.
          </p>
          <div className="patient-hero-actions">
            <Link to="/patient/assessment" className="button button-primary">
              Start assessment <Chevron />
            </Link>
            <span className="patient-hero-time">
              <ClockIcon />
              About 2 minutes
            </span>
          </div>
        </div>
        <AssessmentIllustration />
      </section>

      <div className="patient-grid">
        {/* ===== 2. My reports ===== */}
        <section className="patient-card" aria-labelledby="reports-title">
          <div className="patient-card-head">
            <h2 id="reports-title">My reports</h2>
            <Link to="/patient/reports" className="patient-card-link">
              See all
            </Link>
          </div>

          {reports === null && <p className="patient-empty">Loading your reports…</p>}
          {reports === "error" && (
            <p className="patient-empty">We couldn&apos;t load your reports. Please refresh the page.</p>
          )}
          {Array.isArray(reports) && reports.length === 0 && (
            <p className="patient-empty">No reports yet. Your results will appear here after an assessment.</p>
          )}
          {Array.isArray(reports) && reports.length > 0 && (
            <ul className="report-list">
              {reports.slice(0, REPORTS_SHOWN).map((report) => {
                const level = RESULT_LEVELS[report.decision] ?? RESULT_LEVELS.pending;
                const date = dayOnly(report.createdAt);
                return (
                  <li key={report.id} className="report-row">
                    <span className={`report-dot tone-${level.tone}`} aria-hidden="true" />
                    <div className="report-info">
                      <p className="report-level">{level.label}</p>
                      <p className="report-meta">
                        {date} · {report.cause}
                      </p>
                    </div>
                    <Link
                      to={`/patient/reports/${report.id}`}
                      className="patient-card-link"
                      aria-label={`View report ${report.id} from ${date}`}
                    >
                      View
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="patient-note">Each report can be downloaded as a PDF to show a doctor.</p>
        </section>

        {/* ===== 3. Recovery tracking ===== */}
        <section className="patient-card" aria-labelledby="recovery-title">
          <div className="patient-card-head">
            <h2 id="recovery-title">Recovery tracking</h2>
            <Link to="/patient/recovery" className="patient-card-link">
              Open
            </Link>
          </div>

          <p className="recovery-day">
            Follow how your burn heals: add a photo and a short note every few days, and compare them over time.
          </p>

          <div className="recovery-photos">
            <RecoveryPhoto label="First photo" entry={photos.first} />
            <RecoveryPhoto label="Latest photo" entry={photos.latest} />
            <button
              type="button"
              className="button button-secondary"
              onClick={() => (noteOpen ? closeNote() : setNoteOpen(true))}
              disabled={!newestReport}
              aria-expanded={noteOpen}
              aria-controls="today-note"
            >
              Add today&apos;s note
            </button>
            <Link to="/patient/recovery" className="button button-secondary">
              Add a photo
            </Link>
          </div>

          {/* "Add today's note": a short note, saved for today */}
          {noteOpen && newestReport && (
            <form id="today-note" className="recovery-note-form" onSubmit={saveNote} noValidate>
              <label className="field-label" htmlFor="today-note-text">
                Today&apos;s note
              </label>
              <textarea
                id="today-note-text"
                rows={3}
                maxLength={NOTE_MAX}
                placeholder="How does the burn look and feel today? For example: less red, dressing changed, skin peeling."
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                autoFocus
              />
              <div className="recovery-note-actions">
                <span className="recovery-note-count" aria-live="polite">
                  {noteText.length}/{NOTE_MAX}
                </span>
                <button type="button" className="text-link" onClick={closeNote}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={savingNote}>
                  {savingNote ? "Saving…" : "Save note"}
                </button>
              </div>
            </form>
          )}

          {/* The newest note */}
          {latestNote && !noteOpen && (
            <div className="recovery-note">
              <p className="recovery-note-label">Latest note · {niceDate(latestNote.date)}</p>
              <p className="recovery-note-text">{latestNote.notes}</p>
            </div>
          )}

          {Array.isArray(reports) && reports.length === 0 && (
            <p className="patient-note">Recovery notes start after your first assessment.</p>
          )}

          <p className="patient-note patient-warning">
            Not healed after 2 weeks, or redder, smelly or feverish? See a burn unit.
          </p>
        </section>
      </div>

    
      {/* ===== 5. First aid ===== */}
      <section className="first-aid-strip" aria-labelledby="first-aid-title">
        <span className="first-aid-icon" aria-hidden="true">
          <DropIcon />
        </span>
        <div className="first-aid-copy">
          <h2 id="first-aid-title">First aid for a new burn</h2>
          <p>
            Cool it under cool running tap water for 20 minutes, within 3 hours. No ice, toothpaste or butter.
            Keep the person warm.
          </p>
        </div>
        <Link to="/patient/first-aid" className="text-link">
          Full first-aid guide <Chevron />
        </Link>
      </section>
      </div>
    </div>
  );
}

// One photo box. Shows the photo, or a placeholder with a caption
// (e.g. the entry date), or "not added yet".
function RecoveryPhoto({ label, entry, caption }) {
  // The photo comes from Flask (only the patient who owns it can open it).
  const src = entry ? `/api/recovery/${encodeURIComponent(entry.id)}/photo` : "";
  return (
    <figure className={`recovery-photo${src ? " has-photo" : ""}`}>
      {src ? (
        <img src={src} alt={label} />
      ) : (
        <span className="recovery-photo-empty" aria-hidden="true">
          <CameraIcon />
        </span>
      )}
      <figcaption>{src ? `${label} · ${niceDate(entry.date)}` : caption || `${label} — not added yet`}</figcaption>
    </figure>
  );
}

// Drawing for the hero card: a photo card and a body map with the burn
// area marked, joined by a dashed line.
function AssessmentIllustration() {
  return (
    <div className="patient-hero-visual" aria-hidden="true">
      <svg viewBox="0 0 300 220" className="hero-illustration">
        {/* Soft background blob */}
        <ellipse cx="160" cy="118" rx="128" ry="92" className="illus-blob" />

        {/* Body map (front view) */}
        <g className="illus-body">
          <circle cx="196" cy="44" r="15" />
          <rect x="174" y="64" width="44" height="64" rx="16" />
          <rect x="161" y="66" width="14" height="58" rx="7" transform="rotate(14 168 70)" />
          <rect x="217" y="66" width="14" height="58" rx="7" transform="rotate(-14 224 70)" />
          <rect x="176" y="124" width="17" height="70" rx="8.5" />
          <rect x="199" y="124" width="17" height="70" rx="8.5" />
        </g>

        {/* Marked burn area on the left forearm, with a pulse */}
        <circle cx="160" cy="108" r="14" className="illus-pulse" />
        <circle cx="160" cy="108" r="8" className="illus-mark" />

        {/* Dashed line from the photo to the marked area */}
        <path d="M110 126 C 128 126, 138 112, 151 110" className="illus-link" />

        {/* Photo card */}
        <g className="illus-photo">
          <rect x="34" y="92" width="80" height="94" rx="12" className="illus-photo-card" />
          <rect x="43" y="101" width="62" height="54" rx="7" className="illus-photo-frame" />
          <circle cx="60" cy="118" r="7" className="illus-photo-sun" />
          <path d="M43 148 l18-17 13 12 9-8 22 20 v0 a7 7 0 0 1 -7 0 H50 a7 7 0 0 1 -7 -7Z" className="illus-photo-hill" />
          <rect x="43" y="164" width="40" height="6" rx="3" className="illus-photo-line" />
          <rect x="43" y="174" width="26" height="6" rx="3" className="illus-photo-line" />
        </g>

        {/* Little check badge */}
        <g className="illus-check">
          <circle cx="252" cy="160" r="17" />
          <path d="M244 160.5l5.4 5.4L260 155" />
        </g>
      </svg>
    </div>
  );
}

/* ---------- Small icons ---------- */
const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <circle {...line} cx="12" cy="12" r="8.5" />
      <path {...line} d="M12 7.5V12l3 2" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24">
      <path {...line} d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
      <circle {...line} cx="12" cy="12.5" r="3.5" />
    </svg>
  );
}

function DropIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22">
      <path {...line} d="M12 3.5s6 6.4 6 10.7a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5Z" />
      <path {...line} d="M9.2 14.6a2.9 2.9 0 0 0 2.6 2.6" />
    </svg>
  );
}

export default PatientHomePage;