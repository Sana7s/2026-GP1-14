/* =====================================================================
   BurnCare — pages/staff/StaffProfilePage.jsx
   ---------------------------------------------------------------------
   My profile for healthcare staff (/staff/profile). Read only: the
   details come from the signed-in BurnCare account. Staff sign up on the
   Register page and are approved by the admin, so there is no "create
   profile", "switch profile" or editable Staff ID.
   US-10: when an admin asks for changes, the staff member sees the
   admin's note here, fixes the details and sends the request again
   (PUT /api/auth/staff-request → it goes back to the admins as
   "Waiting for approval").
   Styles: "14. HEALTHCARE STAFF PAGES" in styles.css.
   ===================================================================== */

import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../../api.js";
import { showPopup } from "../../components/PopupNotifications.jsx";
import { initials } from "../../patientData.js";
import { APPROVAL, isApproved, isSpecialist } from "../../staffData.js";

// The same roles as the staff Register page (and backend/validation.py).
const STAFF_ROLES = ["Doctor", "Nurse", "EMS staff (paramedic)", "Burn specialist", "Other"];

// What the admin can ask to change → the field it belongs to.
const CHANGE_LABELS = { name: "Full name", role: "Professional role", scfhs: "SCFHS registration number" };

function StaffProfilePage() {
  const { account, setAccount } = useOutletContext(); // the signed-in staff member (StaffTopBar)
  const changesRequested = account.staffStatus === "changes_requested";
  const status = APPROVAL[account.staffStatus] ?? APPROVAL.pending;
  const approved = isApproved(account);

  const rows = [
    ["Full name", account.fullName],
    ["Professional role", account.staffRole === "Other" && account.staffRoleOther ? account.staffRoleOther : account.staffRole],
    ["Email", account.email],
    ["SCFHS registration number", account.scfhsNumber],
    [
      "Consultations",
      isSpecialist(account) ? "You can answer questions from other staff" : "You can ask approved burn specialists",
    ],
  ];

  return (
    <div className="patient-page profile-page">
      <header className="profile-header">
        <span className="profile-avatar" aria-hidden="true">
          {initials(account.fullName)}
        </span>
        <div>
          <h1>My profile</h1>
          <p>
            {account.staffRole} · {account.email}
          </p>
        </div>
      </header>

      {/* The admin asked for changes: fix them first (top of the page). */}
      {changesRequested && <FixRequest account={account} onSent={setAccount} />}

      <section className="patient-card profile-card" aria-labelledby="details-title">
        <div className="staff-profile-title">
          <h2 id="details-title">Your details</h2>
          <span className={`staff-approval ${status.tone}`}>{status.label}</span>
        </div>
        <dl className="staff-profile-list">
          {rows.map(([label, value]) => (
            <div key={label} className="staff-profile-row">
              <dt>{label}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
        {!changesRequested && (
          <p className="patient-note">
            These details come from your BurnCare account. To change them, contact a BurnCare admin.
          </p>
        )}
      </section>

      {!changesRequested && !approved && (
          <section className="patient-card staff-waiting" role="status">
            <h2>Waiting for admin approval</h2>
            <p>
              The BurnCare team checks your SCFHS registration. New assessment, Reports and Consultations open as soon
              as your account is approved.
            </p>
          </section>
      )}

      <section className="patient-card profile-account" aria-label="Account">
        <Link to="/staff" className="profile-account-link">
          <span>Back to Home</span>
          <span aria-hidden="true">›</span>
        </Link>
      </section>
    </div>
  );
}

/* ---------- US-10: fix the details and send the request again ---------- */
function FixRequest({ account, onSent }) {
  const asked = account.requestedChanges ?? []; // e.g. ["scfhs", "name"]
  const [details, setDetails] = useState({
    fullName: account.fullName ?? "",
    staffRole: account.staffRole ?? "",
    staffRoleOther: account.staffRoleOther ?? "",
    scfhsNumber: account.scfhsNumber ?? "",
  });
  const [problem, setProblem] = useState(null); // { field, message }
  const [sending, setSending] = useState(false);

  const set = (key, value) => {
    setDetails((old) => ({ ...old, [key]: value }));
    if (problem?.field === key) setProblem(null);
  };

  // A field the admin asked to change gets a coral border and a small tag.
  const fieldClass = (key, field) =>
    `field${asked.includes(key) ? " is-requested" : ""}${problem?.field === field ? " is-missing" : ""}`;
  const askedTag = (key) => asked.includes(key) && <span className="staff-asked-tag">Admin asked to change</span>;

  const send = async (event) => {
    event.preventDefault();
    if (sending) return;
    const body = {
      fullName: details.fullName.trim(),
      staffRole: details.staffRole,
      staffRoleOther: details.staffRole === "Other" ? details.staffRoleOther.trim() : "",
      scfhsNumber: details.scfhsNumber.trim(),
    };
    setSending(true);
    try {
      const { user } = await api("/api/auth/staff-request", { method: "PUT", body });
      onSent(user); // status is now "Waiting for approval"
      showPopup("Your request was sent to the BurnCare admins again.");
    } catch (error) {
      setProblem({ field: error.field, message: error.message });
      showPopup(error.message, "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="fix-request" className="patient-card staff-fix" aria-labelledby="fix-title">
      <h2 id="fix-title">A BurnCare admin asked for changes</h2>
      <blockquote className="staff-admin-note">
        <span>Note from the admin</span>
        {account.adminNote || "Please check your registration details."}
      </blockquote>
      {asked.length > 0 && (
        <p className="patient-note">To change: {asked.map((key) => CHANGE_LABELS[key] ?? key).join(", ")}.</p>
      )}

      <form className="staff-fix-form" onSubmit={send} noValidate>
        <div className={fieldClass("name", "fullName")}>
          <label className="field-label" htmlFor="fix-name">
            Full name {askedTag("name")}
          </label>
          <div className="text-input">
            <input
              id="fix-name"
              autoComplete="name"
              maxLength={120}
              value={details.fullName}
              onChange={(event) => set("fullName", event.target.value)}
            />
          </div>
        </div>

        <div className="staff-field-pair">
          <div className={fieldClass("role", "staffRole")}>
            <label className="field-label" htmlFor="fix-role">
              Professional role {askedTag("role")}
            </label>
            <select
              id="fix-role"
              className="staff-select"
              value={details.staffRole}
              onChange={(event) => set("staffRole", event.target.value)}
            >
              {STAFF_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          {details.staffRole === "Other" && (
            <div className={fieldClass("role", "staffRoleOther")}>
              <label className="field-label" htmlFor="fix-role-other">
                Your role
              </label>
              <div className="text-input">
                <input
                  id="fix-role-other"
                  maxLength={60}
                  placeholder="For example: Pharmacist"
                  value={details.staffRoleOther}
                  onChange={(event) => set("staffRoleOther", event.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        <div className={fieldClass("scfhs", "scfhsNumber")}>
          <label className="field-label" htmlFor="fix-scfhs">
            SCFHS registration number {askedTag("scfhs")}
          </label>
          <div className="text-input">
            <input
              id="fix-scfhs"
              maxLength={20}
              placeholder="As shown on your SCFHS card"
              value={details.scfhsNumber}
              onChange={(event) => set("scfhsNumber", event.target.value.toUpperCase())}
            />
          </div>
        </div>

        <div className="staff-form-actions">
          <button type="submit" className="button button-primary" disabled={sending}>
            {sending ? "Sending…" : "Send my request again"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default StaffProfilePage;