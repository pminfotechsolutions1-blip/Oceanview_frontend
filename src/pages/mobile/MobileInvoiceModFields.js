import React from "react";
import { buttonCss } from "./mobileButton";

// Phone layout of the Invoice Modification guest / booking fields (replaces the web page's
// column 1 + column 2 and the GST pair on screens <= 600px). Uses the page's own field
// renderer F() and styles, so values / saving work exactly like the web page.
//   Room No | Booking Guest Name | Check In Guest Name            (full width)
//   Booking Guest Phone | Check In Guest Ph (History)             (2 columns)
//   ID Proof No | Type, State | City, Address | Visiting Purpose
//   Company | Booking ID, Booking Type | Room Type | Food Plan
//   Check In Date | Time, Check Out Date | Time, Nights | Adults | Childs
//   Citizen Ship | Country, Company GST Name | GST No
// Phone CSS for the rest of the page (GST / photos, charges, commission columns marked "im-col"):
// fields two side by side; boxes that are not a single field (buttons, credit company row) stay full width.
export const MOBILE_IM_CSS = `
  @media (max-width: 600px) {
    .im-grid .im-col { display: grid !important; grid-template-columns: 1fr 1fr; gap: 6px 8px !important; align-items: end; }
    .im-grid .im-col > * { min-width: 0; }
    .im-grid .im-col > :not(.f-wrap) { grid-column: 1 / -1; }
    /* % box: same height as the amount box next to it, same width in every row */
    .im-grid .f-badge { height: 36px !important; width: 54px; min-width: 54px !important; box-sizing: border-box;
      justify-content: center !important; font-size: 13px !important; padding: 0 4px !important; }
    .im-grid .f-badge input { width: 28px !important; font-size: 13px !important; }

    /* ── look of the mobile Check Out page ── */
    .im-page { background: #06151d !important; }
    .im-grid .mim-card, .im-grid .im-col {
      background: linear-gradient(#081a23, #081a23) padding-box,
        radial-gradient(ellipse at 50% 50%, #1d5680 0%, #1d5680 62%, #08263a 100%) border-box !important;
      border: 2px solid transparent; border-radius: 3px; padding: 10px;
      box-shadow: 0 0 4px rgba(10,84,131,0.45);
    }
    .im-grid .f-label { color: #dfe8f4 !important; font-size: 12px !important; text-shadow: 0 1px 2px rgba(0,0,0,0.8); }
    .im-grid .hist-lnk, .im-grid .upload-lnk { color: #ff4f8b !important; font-size: 11px !important; }
    .im-grid .f-inp, .im-grid .f-sel, .im-grid .f-ro, .im-grid .f-badge,
    .im-grid input[type="date"], .im-grid input[type="time"] {
      background:
        linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.35) 100%) padding-box,
        linear-gradient(90deg, #070b16 0%, #161d2c 28%, #262e3e 50%, #161d2c 72%, #070b16 100%) padding-box,
        radial-gradient(ellipse at 50% 50%, #4a9fd8 0%, #4a9fd8 62%, #1a5a85 100%) border-box !important;
      border: 1.5px solid transparent !important; border-radius: 3px !important;
      box-shadow: 0 0 5px rgba(124,195,255,0.35), inset 0 0 6px rgba(0,0,0,0.9) !important;
      color: #f4f2ff !important; -webkit-text-fill-color: #f4f2ff !important;
      font-weight: bold !important; text-shadow: 0 0 4px rgba(180,170,255,0.35);
      height: 40px !important; box-sizing: border-box;
    }
    .im-grid .f-ro { display: flex; align-items: center; }
    .im-grid .f-sel option { background: #0b1426; color: #fff; }
    .im-grid input[type="date"]::-webkit-calendar-picker-indicator,
    .im-grid input[type="time"]::-webkit-calendar-picker-indicator { filter: invert(1) !important; opacity: 0.8; }

    /* the mobile pages' glass button (colour from --bc) */
    ${buttonCss('.im-grid .btn')}
    ${buttonCss('.im-pop-btn')}
    .im-grid .btn-red { --bc: #ff0000; }
    .im-grid .btn-green { --bc: #00be0d; }
    .im-grid .btn-o-red { --bc: #ff5e06; }
    .im-grid .btn-pink { --bc: #df27ff; }
    .im-grid .btn-print { --bc: #0eceff; }
  }
`;

export default function MobileInvoiceModFields({ F, formData, set, opts, cityField, nightsField, dtInp }) {
  const row = (cols, children) => (
    <div style={{ display: "grid", gridTemplateColumns: cols, gap: 8, alignItems: "end" }}>{children}</div>
  );
  const dateTime = (title, dateKey, timeKey) => row("1fr 1fr", <>
    <div className="f-wrap">
      <span className="f-label">{title} Date</span>
      <input type="date" style={{ ...dtInp, width: "100%", boxSizing: "border-box" }} value={formData[dateKey] || ""} onChange={(e) => set(dateKey, e.target.value)} />
    </div>
    <div className="f-wrap">
      <span className="f-label">{title} Time</span>
      <input type="time" style={{ ...dtInp, width: "100%", boxSizing: "border-box" }} value={formData[timeKey] || ""} onChange={(e) => set(timeKey, e.target.value)} />
    </div>
  </>);

  return (
    <div className="mim-card" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {F("Room No", "room_number", true)}
      {F("Booking Guest Name", "booking_guest_name")}
      {F("Check In Guest Name", "check_in_guest_name")}
      {row("1fr 1fr", <>
        {F("Booking Guest Phone No", "booking_phone_no")}
        <div className="f-wrap">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="f-label">Check in Guest Ph No</span>
            <span className="hist-lnk">History</span>
          </div>
          <input className="f-inp" value={formData.guest_phone_no || ""} onChange={(e) => set("guest_phone_no", e.target.value)} />
        </div>
      </>)}
      {row("1fr 1fr", <>
        {F("ID Proof No", "id_proof_no")}
        {F("ID Proof Type", "id_proof_type", false, opts.idProofOpts)}
      </>)}
      {row("1fr 1fr", <>
        {F("State Name", "state", false, opts.stateList)}
        {cityField}
      </>)}
      {row("1fr 1fr", <>
        {F("Address", "address")}
        {F("Visiting Purpose", "visiting_purpose", false, opts.visitingPurposes)}
      </>)}
      {row("1fr 1fr", <>
        {F("Company Name", "company_name", false, opts.companiesOpts)}
        {F("Booking ID", "booking_id")}
      </>)}
      {row("1fr 1fr 64px", <>
        {F("Booking Type", "room_type", false, opts.roomTypeOpts)}
        {F("Room Type", "booking_type", false, opts.bookingOpts)}
        {F("Food Plan", "food_plan", false, opts.foodPlanOpts)}
      </>)}
      {dateTime("Check In", "check_in_date", "check_in_time")}
      {dateTime("Check Out", "check_out_date", "check_out_time")}
      {row("1fr 1fr 1fr", <>
        {nightsField}
        {F("No of Adults", "pax")}
        {F("Childs", "child")}
      </>)}
      {row("1fr 1fr", <>
        {F("Citizen Ship", "citizenship", false, opts.citizenshipList)}
        {F("Country Name", "country_name", false, opts.countryList)}
      </>)}
      {row("1fr 1fr", <>
        {F("Company GST Name", "guest_company")}
        {F("Company GST No", "guest_gst_no")}
      </>)}
    </div>
  );
}
