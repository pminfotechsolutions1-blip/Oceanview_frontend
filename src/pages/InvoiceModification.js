import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import API from '../API/API';
import { fetchCachedMaster } from '../API/masterCache';
import { toast } from 'react-toastify';
import { getImageUrl } from '../utils/getImageUrl';
import html2pdf from 'html2pdf.js';
import dayjs from 'dayjs';
import MobileInvoiceModFields, { MOBILE_IM_CSS } from './mobile/MobileInvoiceModFields';
import MobileInvoicePreview from './mobile/MobileInvoicePreview';
import { FIELD_BG, FIELD_SHADOW, HEAD_BG, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from '../components/common/formTheme';
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

/* ─── Design tokens (matching ReservationForm.js) ─────────── */
const BG_PAGE = '#0b1120';
const BG_CARD = '#0f1a2e';
const BG_FIELD = FIELD_BG; // gradient, same boxes as the Reservation Page
const BG_HEADER = HEAD_BG;
const BORDER = '#2c6f8e';
const LABEL_CLR = '#8faac8';
const TEXT_CLR = '#ffffff';
const CYAN = '#00d7d7';
const YELLOW = '#ffaa00';
const GREEN = '#00e676';
const RED_CLR = '#ff4d4d';

/* ─── Global CSS ────────────────────────────────────────────── */
const CSS = `
  .im-page * { box-sizing:border-box; font-family:'Roboto','Helvetica','Arial',sans-serif; }
  .im-page { background:#0E1729; min-height:100vh; padding:8px max(16px, calc((100% - 1600px) / 2)); color:${TEXT_CLR}; }
  .im-inner { width:fit-content; max-width:100%; margin:0px; background:${PANEL_BG}; border:${PANEL_BORDER}; }
  /* desktop: each column in its own box, same as the Check-In Update page */
  @media (min-width: 601px) { .im-box { border:${PANEL_BORDER}; padding:10px; } }

  /* phones only: the 5 columns stack one below the other (desktop unchanged) */
  @media (max-width: 600px) {
    .im-page { padding:10px; }
    /* phones keep their earlier look: no panel box, header with a gap below, labels as before */
    .im-inner { width:auto; background:transparent; border:none; }
    .im-page .sec-bar { margin-bottom:8px; }
    .im-grid { padding:0 !important; }
    .im-grid { grid-template-columns: 1fr !important; gap:6px !important; }
    .im-grid .f-label { font-size:12px; height:auto; line-height:normal; margin-bottom:2px; }
    .im-grid .f-inp, .im-grid .f-sel, .im-grid .f-ro { height:36px; font-size:14px; }
    .im-grid input[type="date"], .im-grid input[type="time"] { height:36px !important; font-size:14px !important; }
    .im-grid .btn { height:38px; font-size:13px; }
  }

  .f-wrap  { display:flex; flex-direction:column; gap:0; }
  .f-label { font-size:11px; color:${LABEL_COLOR}; font-weight:400; text-transform:none; letter-spacing:0px; white-space:nowrap; height:20px; line-height:20px; margin-bottom:0; }

  .f-inp,.f-sel {
    background:${BG_FIELD}; border:1px solid ${BORDER}; border-radius:0px;
    color:${TEXT_CLR}; font-size:12px; height:32px; padding:0 8px;
    width:100%; outline:none; transition:border-color .15s; box-shadow:${FIELD_SHADOW};
  }
  .f-inp:focus,.f-sel:focus { border-color:#4B90FC; }
  .f-inp:disabled { background:${BG_FIELD}; color:${LABEL_CLR} !important; opacity:1; cursor:default; -webkit-text-fill-color:${LABEL_CLR} !important; }
  .f-sel option { background:#1a2b3c; color:#e0e6f0; }

  .f-ro {
    background:${BG_FIELD}; border:1px solid ${BORDER}; border-radius:0px; box-shadow:${FIELD_SHADOW};
    color:${LABEL_CLR} !important; font-size:12px; height:32px; padding:0 8px;
    width:100%; display:flex; align-items:center; overflow:hidden; white-space:nowrap;
  }

  .sec-bar {
    background:${BG_HEADER}; color:#fff; font-size:15px; font-weight:500; border-top:2px solid #3ff0f0; text-shadow:0 1px 2px rgba(0,0,0,0.6);
    padding:5px 16px; border-radius:0px; letter-spacing:0; margin-bottom:0;
  }

  .top-bar {
    background:${BG_CARD}; border:1px solid ${BORDER}; border-radius:0px;
    padding:8px 12px; display:flex; align-items:center; gap:16px;
    margin-bottom:8px; flex-wrap:wrap;
  }
  .top-dt-inp {
    background:${BG_FIELD}; color:${TEXT_CLR}; border:1px solid ${BORDER};
    border-radius:0px; padding:3px 6px; font-size:12px; outline:none;
  }

  /* glass buttons, same as the Reservation Page / mobile pages; colour from --bc */
  .btn {
    --bc:#0eceff; position:relative; isolation:isolate; overflow:hidden;
    height:32px; border-radius:0px; font-size:12px; font-weight:600; cursor:pointer; padding:0 14px; color:#fff;
    background:
      linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.2) 100%),
      linear-gradient(0deg, color-mix(in srgb, var(--bc) 33%, transparent) 0%, transparent 60%),
      rgb(18,20,28);
    border:1px solid rgba(255,255,255,0.22); border-bottom-color:var(--bc);
    text-shadow:0 1px 2px rgba(0,0,0,0.6);
    box-shadow:inset 0 1px 1px rgba(255,255,255,0.45), inset 0 -6px 12px -6px var(--bc);
    transition:filter .2s, transform .15s;
  }
  .btn::after {
    content:""; position:absolute; top:2px; left:4px; right:4px; height:45%; z-index:-1; pointer-events:none;
    background:linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.04) 100%);
  }
  .btn:hover { filter:brightness(1.12); }
  .btn:active { transform:scale(0.96); }
  .btn:disabled { opacity:.5; cursor:not-allowed; }
  .btn-red    { --bc:#ff0000; }
  .btn-green  { --bc:#00be0d; }
  .btn-teal   { --bc:#0eceff; }
  .btn-orange { --bc:#ff5e06; }
  .btn-yellow { --bc:#ffc400; }
  .btn-purple { --bc:#df27ff; }
  .btn-cyan   { --bc:#0eceff; }
  .btn-pink   { --bc:#e0217a; }
  .btn-o-red  { --bc:#ff5e06; }

  .upload-lnk { color:${YELLOW}; font-size:10px; font-weight:700; cursor:pointer; }
  .hist-lnk   { color:${YELLOW}; font-size:10px; font-weight:700; cursor:pointer; }

  .chk-lbl { font-size:11px; color:${TEXT_CLR}; display:flex; align-items:center; gap:4px; cursor:pointer; }
  .chk-lbl input { accent-color:${CYAN}; width:14px; height:14px; }
  .nxt-inv { font-size:11px; color:${TEXT_CLR}; }
  .nxt-inv span { color:${CYAN}; font-weight:700; }
`;

/* ─── numberToWords ──────────────────────────────────────────── */
const numberToWords = (num) => {
  const a = ['', 'ONE ', 'TWO ', 'THREE ', 'FOUR ', 'FIVE ', 'SIX ', 'SEVEN ', 'EIGHT ', 'NINE ', 'TEN ',
    'ELEVEN ', 'TWELVE ', 'THIRTEEN ', 'FOURTEEN ', 'FIFTEEN ', 'SIXTEEN ', 'SEVENTEEN ', 'EIGHTEEN ', 'NINETEEN '];
  const b = ['', '', 'TWENTY ', 'THIRTY ', 'FORTY ', 'FIFTY ', 'SIXTY ', 'SEVENTY ', 'EIGHTY ', 'NINETY '];
  const cv = n => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + a[n % 10];
    if (n < 1000) return a[Math.floor(n / 100)] + 'HUNDRED ' + cv(n % 100);
    if (n < 100000) return cv(Math.floor(n / 1000)) + 'THOUSAND ' + cv(n % 1000);
    if (n < 10000000) return cv(Math.floor(n / 100000)) + 'LAKH ' + cv(n % 100000);
    return cv(Math.floor(n / 10000000)) + 'CRORE ' + cv(n % 10000000);
  };
  const [r, p] = parseFloat(num).toFixed(2).split('.');
  let s = 'RUPEES ' + cv(parseInt(r));
  if (parseInt(p) > 0) s += 'AND ' + cv(parseInt(p)) + 'PAISA ';
  return s + 'ONLY';
};

/* ─── Image URL builder ──────────────────────────────────────── */
const imgUrl = p => getImageUrl(p);

/* ─── Invoice HTML for Print / PDF ──────────────────────────── */
const getInvoiceHTML = (fd, hd = {}) => {
  const cgst = (parseFloat(fd.gst_amount || 0) / 2).toFixed(2);
  const sgst = cgst;
  const totalTax = parseFloat(fd.gst_amount || 0).toFixed(2);
  const words = numberToWords(fd.gross_amount || 0);
  const imgs = (hd.guestImages || []);

  const fmtDate = (dStr) => {
    if (!dStr) return '';
    const d = dayjs(dStr);
    return d.isValid() ? d.format('DD-MMM-YYYY') : dStr;
  };

  let addressLines = [];
  if (hd.address) {
    addressLines = hd.address.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  } else {
    if (hd.city) addressLines.push(hd.city);
    if (hd.state) addressLines.push(hd.state);
    if (hd.email) addressLines.push(`mail id: ${hd.email}`);
    if (hd.phone) addressLines.push(`Ph No: ${hd.phone}`);
  }

  const rawGstin = (hd.gstin || hd.gst_no || '').replace(/^GSTIN:\s*/i, '').trim();

  const roomChargesFormatted = parseFloat(fd.room_charges || 0).toFixed(0);
  const roomTotalFormatted = parseFloat(fd.room_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const grossAmountFormatted = parseFloat(fd.gross_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const advanceFormatted = parseFloat(fd.advance_paid || 0).toFixed(2);
  const balanceFormatted = parseFloat(fd.balance || 0).toFixed(2);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice - ${fd.invoice_no || ''}</title>
  <style>
    @page { size: A5 portrait; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; color: #000; -webkit-print-color-adjust: exact; }
    body { padding: 22px 24px 20px 24px; }

    /* ── OUTER CONTAINER ── */
    .inv-outer {
      border: 1.5px solid #000;
      width: 100%;
      background: #fff;
    }

    /* ── HEADER ── */
    .hdr-wrap { padding: 20px 16px 20px 30px; }
    .hdr-table { width: 100%; border-collapse: collapse; }
    .logo-img { max-height: 75px; max-width: 215px; object-fit: contain; display: block; }
    .hdr-right { text-align: right; font-size: 11px; line-height: 1.5; vertical-align: top; color: #000; }
    .gstin-line { font-weight: bold; }

    /* ── INVOICE TITLE ── */
    .title-bar {
      border-top: 1.5px solid #000;
      border-bottom: 1.5px solid #000;
      text-align: center;
      font-size: 17px;
      font-weight: bold;
      letter-spacing: 2px;
      padding: 5px 0;
    }

    /* ── GUEST DETAILS GRID ── */
    .grid-wrap { padding: 10px 16px 10px 16px; }
    .grid-table { width: 100%; border-collapse: collapse; }
    .grid-table td { padding: 4.5px 0; font-size: 12px; vertical-align: middle; color: #000; }
    .g-lbl  { font-weight: normal; white-space: nowrap; text-align: left;  width: 90px;  padding-left: 4px; }
    .g-val  { font-weight: bold; padding-left: 6px; }
    .g-lbl2 { font-weight: normal; white-space: nowrap; text-align: left;  width: 110px; padding-left: 4px; }
    .g-val2 { font-weight: bold; white-space: nowrap; padding-left: 6px; }

    /* ── DIVIDER ── */
    .divider { border: none; border-top: 1.5px solid #000; margin: 0; }

    /* ── CHARGES & TAX SECTION (Exact match for 1st Image) ── */
    .ch-wrap { padding: 10px 16px 8px 16px; }
    .ch-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .ch-table td { font-size: 12px; vertical-align: middle; padding: 3.5px 0; color: #000; }
    .ch-table td.tax-block-col { text-align: right; padding-right: 15px !important; font-weight: normal; color: #000; }
    .ch-table td.tax-lbl-col { text-align: right; padding-right: 10px !important; font-weight: normal; color: #000; }
    .ch-table td.tax-val-col { text-align: left; padding-left: 8px !important; font-weight: normal; color: #000; }
    .ch-table td.amt-col { text-align: right; padding-right: 0 !important; font-weight: bold; color: #000; }

    /* ── TOTAL BAR ── */
    .total-bar {
      border-top: 1.5px solid #000;
      border-bottom: 1.5px solid #000;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 7px 16px;
      margin: 6px 0 0 0;
    }
    .total-words { font-weight: bold; text-transform: uppercase; font-size: 10.5px; max-width: 55%; line-height: 1.4; }
    .total-amt { display: flex; align-items: baseline; gap: 14px; white-space: nowrap; }
    .total-lbl { font-size: 15px; font-weight: bold; }
    .total-num { font-size: 20px; font-weight: bold; }

    /* ── TERMS + ADVANCE/CREDIT ── */
    .bottom-wrap {
      padding: 14px 16px 16px 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .bottom-row { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; }
    .terms-box {
      width: 58%;
      font-size: 10px;
      line-height: 1.45;
      color: #000;
      border: none;
      padding: 0;
    }
    .adv-box { width: 36%; font-size: 12px; display: flex; flex-direction: column; gap: 7px; }
    .adv-row { display: flex; justify-content: space-between; color: #000; }
    .adv-val { font-weight: bold; }

    /* ── FOOTER: Guest Signature | Front Office | Stamp ── */
    .footer-sig {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 28px;
    }
    .sig-guest { font-size: 13px; font-weight: bold; color: #000; width: 35%; }
    .sig-front { font-size: 13px; font-weight: bold; color: #000; width: 35%; text-align: center; }
    .sig-stamp { width: 30%; display: flex; justify-content: flex-end; }
    .stamp-img { width: 85px; height: 85px; object-fit: contain; display: block; margin-top: -35px; }
  </style>
</head>
<body>
  <div class="inv-outer">

    <!-- ══ HEADER ══ -->
    <div class="hdr-wrap">
      <table class="hdr-table">
        <tr>
          <td style="vertical-align:top; width:42%;">
            ${hd.logoDataUrl
      ? `<img src="${hd.logoDataUrl}" class="logo-img">`
      : `<div style="font-size:20px;font-weight:bold;line-height:1.1;">${hd.name || 'MARINA GRAND'}</div>`}
          </td>
          <td class="hdr-right" style="vertical-align:top; width:58%;">
            ${addressLines.map(l => `<div>${l}</div>`).join('')}
            ${rawGstin ? `<div class="gstin-line">GSTIN: ${rawGstin}</div>` : ''}
          </td>
        </tr>
      </table>
    </div>

    <!-- ══ TITLE ══ -->
    <div class="title-bar">INVOICE</div>

    <!-- ══ GUEST DETAILS (4-col: lbl | val | lbl | val) ══ -->
    <div class="grid-wrap">
      <table class="grid-table">
        <colgroup>
          <col style="width:90px">
          <col style="width:35%">
          <col style="width:110px">
          <col>
        </colgroup>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">Name</span> :</td>
          <td class="g-val" colspan="3" style="white-space: nowrap;">${(fd.guest_name || fd.check_in_guest_name || '').toUpperCase()}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">Company</span> :</td>
          <td class="g-val" colspan="3" style="white-space: nowrap;">${fd.guest_company || fd.cust_gst_company || fd.guest_gst_company || ''}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">City Name</span> :</td>
          <td class="g-val">${(fd.city_name || fd.city || '').toUpperCase()}</td>
          <td class="g-lbl2"><span style="display:inline-block;width:92px;">Invoice No</span> :</td>
          <td class="g-val2">${fd.invoice_no || ''}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">State</span> :</td>
          <td class="g-val">${(fd.state || fd.state_name || '').toUpperCase()}</td>
          <td class="g-lbl2"><span style="display:inline-block;width:92px;">Ch.In Date</span> :</td>
          <td class="g-val2">${fmtDate(fd.check_in_date)}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">Phone No</span> :</td>
          <td class="g-val">${fd.phone_no || fd.guest_phone_no || ''}</td>
          <td class="g-lbl2"><span style="display:inline-block;width:92px;">Ch.Out Date</span> :</td>
          <td class="g-val2">${fmtDate(fd.check_out_date)}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">GST No</span> :</td>
          <td class="g-val">${fd.guest_gst_no || fd.customer_gst_no || fd.company_gst_no || ''}</td>
          <td class="g-lbl2"><span style="display:inline-block;width:92px;">Company Type</span> :</td>
          <td class="g-val2">${fd.company_type || 'MMT'}</td>
        </tr>
        <tr>
          <td class="g-lbl"><span style="display:inline-block;width:72px;">Room No</span> :</td>
          <td class="g-val">
            <span style="font-weight:bold;">${fd.room_number || fd.room_no || ''}</span>
            &nbsp;&nbsp;
            <span style="font-weight:normal;margin-left:50px;">Pax :</span>
            <span style="font-weight:bold;"> ${fd.pax || 2}</span>
          </td>
          <td class="g-lbl2"><span style="display:inline-block;width:92px;">Booking ID</span> :</td>
          <td class="g-val2" style="font-size:10.5px;">${fd.booking_id || ''}</td>
        </tr>
      </table>
    </div>

    <!-- ══ DIVIDER ══ -->
    <hr class="divider">

    <!-- ══ CHARGES & TAX TABLE (Exact match for 1st Image) ══ -->
    <div class="ch-wrap">
      <table class="ch-table">
        <colgroup>
          <col style="width: 80px;">
          <col>
          <col style="width: 140px;">
          <col style="width: 110px;">
        </colgroup>

        <!-- Room Charges Row -->
        <tr>
          <td class="hsn-col">996311</td>
          <td colspan="2" class="desc-col">
            Room Charges &nbsp;&nbsp; Rs: ${roomChargesFormatted}/- &times; ${fd.nights_count || 1} Day(s)
          </td>
          <td class="amt-col">${roomTotalFormatted}</td>
        </tr>

        <!-- Vertical whitespace gap matching 1st Image -->
        <tr>
          <td colspan="4" style="height: 35px;"></td>
        </tr>

        <!-- Sub Total Row -->
        <tr>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td class="tax-block-col">Sub Total</td>
          <td class="amt-col">${roomTotalFormatted}</td>
        </tr>

        <!-- CGST Row -->
        <tr>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td class="tax-lbl-col">CGST</td>
          <td class="tax-val-col">${cgst}</td>
        </tr>

        <!-- SGST Row -->
        <tr>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td class="tax-lbl-col">SGST</td>
          <td class="tax-val-col">${sgst}</td>
        </tr>

        <!-- Total Tax Row (with 996311 on far left) -->
        <tr>
          <td class="hsn-col">996311</td>
          <td>&nbsp;</td>
          <td class="tax-block-col">Total Tax</td>
          <td class="amt-col">${totalTax}</td>
        </tr>
      </table>
    </div>

    <!-- ══ TOTAL BAR ══ -->
    <div class="total-bar">
      <div class="total-words">${words}</div>
      <div class="total-amt">
        <span class="total-lbl">Total</span>
        <span class="total-num">${grossAmountFormatted}</span>
      </div>
    </div>

    <!-- ══ TERMS + ADVANCE/CREDIT + FOOTER (Exact Match for Image 1) ══ -->
    <div class="bottom-wrap">
      <div>
        <div class="bottom-row">
          <div class="terms-box">
            I agree that my library for the bill is not waved and every to be held personally liable in the ever that the indicated person/company/association fails to pay for any part of the full amount of these charges. I authorised the hotel management to charge my credit/debit card for any charges not settled upon departure.
          </div>
          <div class="adv-box">
            <div class="adv-row">
              <span>Advance</span>
              <span class="adv-val">${advanceFormatted}</span>
            </div>
            <div class="adv-row">
              <span>Credit</span>
              <span class="adv-val">${balanceFormatted}</span>
            </div>
          </div>
      </div>

      <!-- ══ FOOTER: Guest Signature | Front Office | Stamp ══ -->
      <div class="footer-sig">
        <div class="sig-guest">Guest Signature</div>
        <div class="sig-front">Front Office</div>
        <div class="sig-stamp">
          ${hd.stampDataUrl ? `<img src="${hd.stampDataUrl}" class="stamp-img" onerror="this.style.display='none'"/>` : ''}
        </div>
      </div>
    </div>

  </div>
</body>
</html>`;
};

/* ─── Atom components ───────────────────────────────────────── */
// Balance due = CREDIT, over-paid (negative balance) = REFUND, settled = CLEAR
const payModeFor = (bal) => {
  const b = parseFloat(bal || 0);
  return b > 0.005 ? 'CREDIT' : (b < -0.005 ? 'REFUND' : 'CLEAR');
};

function FInput({ label, name, value, onChange, disabled, options, extraLabel, onExtraClick, freeText }) {
  return (
    <div className="f-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="f-label">{label}</span>
        {extraLabel && <span className={extraLabel === 'Upload' ? 'upload-lnk' : 'hist-lnk'} onClick={onExtraClick}>{extraLabel}</span>}
      </div>
      {options && freeText ? (
        // Typeable field: options are only suggestions, any entered text is kept
        <>
          <input className="f-inp" list={`dl-${name}`} disabled={disabled}
            value={value !== undefined && value !== null ? value : ''}
            onChange={e => onChange && onChange(name, e.target.value.toUpperCase())} />
          <datalist id={`dl-${name}`}>
            {options.map((o, i) => <option key={i} value={o} />)}
          </datalist>
        </>
      ) : options ? (
        <select className="f-sel" value={value || ''} disabled={disabled}
          onChange={e => onChange && onChange(name, e.target.value)}>
          <option value=""> </option>
          {[...new Set([...options, value ? String(value).toUpperCase() : null].filter(Boolean))].map((o, i) => (
            <option key={i} value={o}>{o}</option>
          ))}
        </select>
      ) : disabled ? (
        <div className="f-ro">{value !== undefined && value !== null && value !== '' ? value : 'Defult'}</div>
      ) : (
        <input className="f-inp" value={value !== undefined && value !== null ? value : ''}
          onChange={e => onChange && onChange(name, e.target.value)} />
      )}
    </div>
  );
}

function FBadge({ label, name, badge, value, onChange, disabled, onBadgeChange }) {
  const badgeStyle = {
    background: BG_FIELD, border: `1px solid ${BORDER}`, borderRadius: 0,
    color: TEXT_CLR, fontSize: 11, fontWeight: 700, height: 32, minWidth: 40, boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px'
  };
  return (
    <div className="f-wrap">
      <span className="f-label">{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {disabled
          ? <div className="f-ro" style={{ flex: 1 }}>{value !== undefined && value !== null && value !== '' ? value : 'Defult'}</div>
          : <input className="f-inp" style={{ flex: 1 }} value={value !== undefined && value !== null ? value : ''}
            onChange={e => onChange && onChange(name, e.target.value)} />
        }
        {onBadgeChange ? (
          // editable percentage: number box + "%"
          <div className="f-badge" style={{ ...badgeStyle, padding: '0 4px', gap: 1 }}>
            <input value={badge} onChange={e => onBadgeChange(e.target.value.replace(/[^0-9.]/g, ''))}
              style={{ width: 34, background: 'transparent', border: 'none', outline: 'none', color: TEXT_CLR,
                fontSize: 11, fontWeight: 700, textAlign: 'right', padding: 0 }} />
            <span>%</span>
          </div>
        ) : (
          <div className="f-badge" style={badgeStyle}>{badge}</div>
        )}
      </div>
    </div>
  );
}

function PhotoBox({ url, onClickPhoto, onUploadClick, isUploading }) {
  return (
    <div
      onClick={() => {
        if (url) onClickPhoto(url);
        else onUploadClick();
      }}
      style={{
        background: BG_FIELD, border: `1px solid ${url ? CYAN : BORDER}`,
        borderRadius: 0, height: 78, overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        position: 'relative'
      }}
      title={url ? "Click to view full screen image" : "Click to upload image"}
    >
      {url ? (
        <>
          <img src={url} alt="Guest ID" style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }} />
          <div style={{ display: 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: CYAN, fontSize: 11, textAlign: 'center', width: '100%', height: '100%' }}>
            Photo View<br />&amp;<br />Upload
          </div>
        </>
      ) : (
        <div style={{ color: CYAN, fontSize: 11, textAlign: 'center', lineHeight: 1.8 }}>
          {isUploading ? 'Uploading...' : <>Photo View<br />&amp;<br />Upload</>}
        </div>
      )}
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────── */
const InvoiceModification = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);
  const [hotelData, setHotelData] = useState({});
  const [companies, setCompanies] = useState([]);
  const [bookingTypes, setBookingTypes] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [foodPlans, setFoodPlans] = useState([]);
  const [creditCompanies, setCreditCompanies] = useState([]);
  const [isCreditMasterOpen, setIsCreditMasterOpen] = useState(false);
  const [newCreditCompany, setNewCreditCompany] = useState('');
  const [stateList, setStateList] = useState([]);
  const [visitingPurposes, setVisitingPurposes] = useState([]);
  const [citizenshipList, setCitizenshipList] = useState([]);
  const [countryList, setCountryList] = useState([]);
  const [districtList, setDistrictList] = useState([]);
  const [rawStatesData, setRawStatesData] = useState([]);
  const [rawDistrictsData, setRawDistrictsData] = useState([]);
  const [nextInvoice, setNextInvoice] = useState('');
  // Invoice No box while the stay has no invoice yet: shows Next Invoice No; staff may type another number
  // (kept apart from formData so the main Update never saves it — only "Update No" does)
  const [invDraft, setInvDraft] = useState(null);
  const isPlaceholderInv = (v) => {
    const s = String(v || '').trim().toUpperCase();
    return !s || ['HOV-0000', 'HOV-000', '0', 'N/A'].includes(s);
  };
  const invBoxValue = isPlaceholderInv(formData.invoice_no) ? (invDraft ?? nextInvoice ?? '') : (formData.invoice_no || '');
  const onInvBoxChange = (v) => {
    if (isPlaceholderInv(formData.invoice_no)) setInvDraft(v.toUpperCase());
    else set('invoice_no', v);
  };
  const [printBill, setPrintBill] = useState(false);
  // Delete Inv.No / Update No show only after the invoice number box is clicked; a click
  // anywhere outside that panel hides them again
  const [showInvButtons, setShowInvButtons] = useState(false);
  const invPanelRef = useRef(null);
  useEffect(() => {
    if (!showInvButtons) return undefined;
    const hide = (e) => { if (!invPanelRef.current?.contains(e.target)) setShowInvButtons(false); };
    document.addEventListener('mousedown', hide);
    return () => document.removeEventListener('mousedown', hide);
  }, [showInvButtons]);

  // Image Upload and Lightbox state & refs
  const [lightboxImage, setLightboxImage] = useState(null);
  const [uploadingImg, setUploadingImg] = useState([false, false]);
  const imageInputRef0 = useRef(null);
  const imageInputRef1 = useRef(null);

  const handleImageUpload = async (index, file) => {
    if (!file || !id) return;
    setUploadingImg(prev => { const a = [...prev]; a[index] = true; return a; });
    try {
      const fd = new FormData();
      fd.append('guest_image', file);
      fd.append('check_in_id', id);
      fd.append('image_index', index);
      const res = await api.post('api/check-in-images', fd);
      const newImgs = res?.data?.guest_images || res?.data?.data?.guest_images;
      if (newImgs && Array.isArray(newImgs)) {
        const mapped = newImgs.map(imgUrl).filter(Boolean);
        setFormData(prev => ({ ...prev, guest_images: mapped }));
      } else {
        fetchInvoiceData();
      }
      toast.success('Image uploaded successfully');
    } catch (e) {
      toast.error('Image upload failed');
    } finally {
      setUploadingImg(prev => { const a = [...prev]; a[index] = false; return a; });
    }
  };

  const getFilteredDistricts = (selectedStateName) => {
    if (!rawDistrictsData || !rawDistrictsData.length) return [];
    if (!selectedStateName) {
      return [...new Set(rawDistrictsData.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
    }
    const stateUpper = selectedStateName.toUpperCase();
    const matchedState = rawStatesData.find(s => {
      const sName = (s.name || s.state_name || s.title || String(s)).toUpperCase();
      return sName === stateUpper;
    });

    const filtered = rawDistrictsData.filter(d => {
      if (matchedState && (String(d.state_id) === String(matchedState.id))) return true;
      const dStateName = (d.state_name || d.state?.name || d.state || "").toUpperCase();
      if (dStateName && dStateName === stateUpper) return true;
      return false;
    });

    if (filtered.length === 0) {
      return [...new Set(rawDistrictsData.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
    }

    return [...new Set(filtered.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
  };

  const set = (name, val) => setFormData(p => {
    const next = { ...p, [name]: val };
    if (name === 'state') {
      next.country_name = next.country_name || "INDIA";
      const filteredCities = getFilteredDistricts(val);
      if (next.district_name && !filteredCities.includes(next.district_name.toUpperCase())) {
        next.district_name = "";
        next.city_name = "";
      }
    }
    // City Name is saved in the district_name column; city_name is kept for the invoice print
    if (name === 'district_name') next.city_name = val;
    // A new company always empties Booking ID / Booking Type / Room Type / Food Plan (even when the
    // company has just one option), so staff choose them again from that company's options
    if (name === 'company_name' && (val || '').toUpperCase() !== (p.company_name || '').toUpperCase()) {
      next.booking_id = '';
      next.room_type = '';
      next.booking_type = '';
      next.food_plan = '';
      // typed commission percentages belonged to the old company
      ['comm_per_edit', 'comm_gst_per_edit', 'tcs_per_edit', 'tds_per_edit',
        'comm_amt_edit', 'comm_gst_amt_edit', 'tcs_amt_edit', 'tds_amt_edit'].forEach(k => { delete next[k]; });
    }
    // Commission / GST / TCS / TDS: typing the % drops a typed amount (amount is then worked out from the %)
    if (/^(comm|comm_gst|tcs|tds)_per_edit$/.test(name)) delete next[name.replace('_per_edit', '_amt_edit')];
    if (name === 'guest_company') {
      next.cust_gst_company = val;
      next.guest_gst_company = val;
    }
    if (name === 'guest_gst_no') {
      next.customer_gst_no = val;
      next.company_gst_no = val;
    }

    const financialFields = ['room_charges', 'nights_count', 'total_charges', 'gst_amount', 'gross_amount', 'advance_paid', 'include_tax', 'tcs', 'tds', 'commission_amt', 'commission_on_gst'];
    if (financialFields.includes(name)) {
      const rc = parseFloat(name === 'room_charges' ? val : next.room_charges || 0);
      const rn = parseFloat(name === 'nights_count' ? val : next.nights_count || 0);
      const adv = parseFloat(name === 'advance_paid' ? val : next.advance_paid || 0);
      const gstRate = parseFloat(next.gst_rate || next.master_tax_value || 12);
      const incTax = !!(name === 'include_tax' ? val : next.include_tax);

      let rTotal = parseFloat(name === 'total_charges' ? val : next.total_charges || 0);
      let gstAmt = parseFloat(name === 'gst_amount' ? val : next.gst_amount || 0);
      let gross = parseFloat(name === 'gross_amount' ? val : next.gross_amount || 0);

      if (name === 'room_charges' || name === 'nights_count' || name === 'include_tax') {
        // Same rules as the Check Out page (api/calculate-checkin-financials):
        //  Include Tax ✔ : the room charge already contains the tax -> gross = charge x nights,
        //                  tax = gross x rate/(100+rate), total charges = gross - tax
        //  Include Tax ✘ : the room charge is the base -> total charges = charge x nights,
        //                  gross = total charges + rate% (rounded to the rupee), tax = gross - total charges
        if (incTax) {
          gross = Math.round(rc * rn * 100) / 100;
          gstAmt = Math.round(gross * (gstRate / (100 + gstRate)) * 100) / 100;
          rTotal = gross - gstAmt;
        } else {
          rTotal = Math.round(rc * rn * 100) / 100;
          gross = Math.round(rTotal * ((100 + gstRate) / 100));
          gstAmt = Math.round((gross - rTotal) * 100) / 100;
        }
      } else if (name === 'total_charges') {
        rTotal = parseFloat(val || 0);
        if (incTax) {
          gstAmt = rTotal - (rTotal / (1 + gstRate / 100));
          gross = rTotal;
        } else {
          gstAmt = (rTotal * gstRate) / 100;
          gross = rTotal + gstAmt;
        }
      } else if (name === 'gst_amount') {
        gstAmt = parseFloat(val || 0);
        gross = incTax ? rTotal : (rTotal + gstAmt);
      } else if (name === 'gross_amount') {
        gross = parseFloat(val || 0);
      }

      let balVal = gross - adv;
      if (Math.abs(balVal) < 0.005) balVal = 0;
      let finalBalStr = balVal.toFixed(2);
      if (finalBalStr === "-0.00") finalBalStr = "0.00";
      const autoPayMode = payModeFor(finalBalStr);

      const cAmt = parseFloat(next.commission_amt || 0);
      const cGst = parseFloat(next.commission_on_gst || 0);
      const tcs = parseFloat(next.tcs || 0);
      const tds = parseFloat(next.tds || 0);
      const totComm = cAmt + cGst + tcs + tds;

      next.room_charges = name === 'room_charges' ? val : next.room_charges;
      next.nights_count = name === 'nights_count' ? val : next.nights_count;
      next.total_charges = name === 'total_charges' ? val : rTotal.toFixed(2);
      next.room_total = next.total_charges;
      next.gst_amount = name === 'gst_amount' ? val : gstAmt.toFixed(2);
      next.gross_amount = name === 'gross_amount' ? val : gross.toFixed(2);
      next.advance_paid = name === 'advance_paid' ? val : next.advance_paid;
      next.balance = finalBalStr;
      next.balance_amt = finalBalStr;
      next.trans_mode = autoPayMode;
      next.pay_mode = autoPayMode;
      next.ch_out_pay_mode = autoPayMode;
      next.total_commission = totComm.toFixed(2);
      next.pay_at_hotel = next.gross_amount;

      if (['room_charges', 'total_charges', 'gross_amount'].includes(name)) {
        const isLow = Boolean(
          next.low_price || next.low_price_approved || next.is_low_price_approved
        );
        // hike = original price - new gross (how much it was discounted)
        const origG = parseFloat(next.original_gross || 0);
        const hp = isLow && origG > 0 ? Math.max(0, origG - parseFloat(next.gross_amount || 0)) : 0;
        next.hike_price = hp.toFixed(2);
        next.hike_price_formatted = hp.toFixed(2);
        next.hike_amount = hp.toFixed(2);
        next.price_hike = hp.toFixed(2);
      }
    }

    return next;
  });

  /* ── Advance History Modal State & Logic ── */
  const [isAdvModalOpen, setIsAdvModalOpen] = useState(false);
  const [advHistory, setAdvHistory] = useState([]);
  const [advLoading, setAdvLoading] = useState(false);
  const [advAddData, setAdvAddData] = useState({ amount: '', mode: 'CASH' });

  const fetchAdvHistory = async () => {
    setAdvLoading(true);
    try {
      const resId = formData.reservation_id || location.state?.reportData?.reservation_id || formData.id || id;
      let list = [];
      if (resId) {
        const res = await api.get(`api/advances?reservation_id=${resId}`);
        list = res?.data?.data || res?.data || [];
      }
      setAdvHistory(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to fetch advance history', e);
    } finally {
      setAdvLoading(false);
    }
  };

  const handleOpenAdvModal = () => {
    setAdvAddData({ amount: '', mode: 'CASH' });
    fetchAdvHistory();
    setIsAdvModalOpen(true);
  };

  const handleAddAdvance = async () => {
    if (!advAddData.amount || parseFloat(advAddData.amount) <= 0) {
      toast.error('Enter a valid advance amount');
      return;
    }
    if (!advAddData.mode) {
      toast.error('Please select a Payment Mode');
      return;
    }
    setAdvLoading(true);
    try {
      const resId = formData.reservation_id || formData.id || id;
      await api.post('api/advances', {
        reservation_id: resId,
        booking_id: formData.booking_id || '',
        check_in_id: id,
        advance_amount: advAddData.amount,
        pay_mode: advAddData.mode,
        advance_type: 'INVOICE UPDATE ADVANCE',
        reserved_username: formData.reserved_username || formData.reserved_by || localStorage.getItem("user_name") || ""
      });
      toast.success('Advance added successfully');
      setAdvAddData({ amount: '', mode: 'CASH' });
      fetchAdvHistory();
      fetchInvoiceData();
    } catch (e) {
      toast.error('Error saving advance');
    } finally {
      setAdvLoading(false);
    }
  };

  const fetchNextInvoice = async () => {
    try {
      const invRes = await api.get('api/reports/next-invoice-number');
      if (invRes?.data?.next_invoice_no) {
        setNextInvoice(invRes.data.next_invoice_no);
      }
    } catch (err) { }
  };

  /* ── initial load ── */
  useEffect(() => {
    fetchHotelData();
    fetchMasterData();
    fetchNextInvoice();
    // Always load the saved check-in: the report row the page was opened from has no
    // booking guest / city (district_name), and saving it blanked those columns
    fetchInvoiceData();
  }, [id]);

  /* ── calculate nights count ── */
  const calculateNights = (inDate, outDate) => {
    if (!inDate || !outDate) return 1;
    const parseDate = (dStr) => {
      if (!dStr) return null;
      const str = String(dStr).trim();
      if (str.includes('-')) {
        const parts = str.split('-');
        if (parts[0].length === 4) {
          return new Date(parts[0], parts[1] - 1, parts[2]);
        } else if (parts[2].length === 4) {
          return new Date(parts[2], parts[1] - 1, parts[0]);
        }
      }
      return new Date(str);
    };

    const dIn = parseDate(inDate);
    const dOut = parseDate(outDate);
    if (!dIn || !dOut || isNaN(dIn.getTime()) || isNaN(dOut.getTime())) return 1;

    const utcIn = Date.UTC(dIn.getFullYear(), dIn.getMonth(), dIn.getDate());
    const utcOut = Date.UTC(dOut.getFullYear(), dOut.getMonth(), dOut.getDate());
    const diffDays = Math.round((utcOut - utcIn) / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  };

  /* ── auto calculate nights_count when dates change ── */
  // Only on date changes (not on nights_count), so a manually typed night count is kept
  useEffect(() => {
    if (loading || !formData.check_in_date || !formData.check_out_date) return;
    const n = calculateNights(formData.check_in_date, formData.check_out_date);
    // Through set() so the room total / tax / gross follow the new night count
    if (Number(formData.nights_count) !== n) set('nights_count', n);
  }, [formData.check_in_date, formData.check_out_date, loading]);



  /* ── fetches ── */
  const fetchMasterData = async () => {
    try {
      const [rc, rr, rb, rf, rcr, rs, rp, rci, rco, rd] = await Promise.all([
        fetchCachedMaster('api/company-masters'),
        fetchCachedMaster('api/room-types'),
        fetchCachedMaster('api/booking-types'),
        fetchCachedMaster('api/food-plans'),
        fetchCachedMaster('api/credit-companies'),
        fetchCachedMaster('api/states'),
        fetchCachedMaster('api/visiting-purposes'),
        fetchCachedMaster('api/citizenships'),
        fetchCachedMaster('api/countries'),
        fetchCachedMaster('api/districts')
      ]);
      setCompanies(rc || []);
      setRawStatesData(rs || []);
      setRawDistrictsData(rd || []);
      setRoomTypes(rr || []);
      setBookingTypes(rb || []);
      setFoodPlans(rf || []);
      setCreditCompanies(rcr || []);
      setStateList((rs || []).map(s => (s.name || s.state_name || s).toUpperCase()).filter(Boolean));
      setVisitingPurposes((rp || []).map(p => (p.visiting_purpose || p.name || p).toUpperCase()).filter(Boolean));
      setCitizenshipList((rci || []).map(c => (c.citizenship || c.name || c).toUpperCase()).filter(Boolean));
      setCountryList((rco || []).map(c => (c.name || c.country_name || c).toUpperCase()).filter(Boolean));
      setDistrictList((rd || []).map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean));
    } catch (e) { console.error('Master data', e); }
  };

  const fetchHotelData = async () => {
    try {
      const res = await api.get('api/hotels');
      const list = res?.data?.data || res?.data || [];
      const first = Array.isArray(list) ? list[0] : list;
      if (first) {
        let logoUrl = first.logo ? getImageUrl(first.logo) : '';
        let stampUrl = first.stamp ? getImageUrl(first.stamp) : '';
        setHotelData({
          name: (first.name || '').toUpperCase(),
          address: first.address || '',
          email: first.email || '',
          phone: first.phone || first.contact || '',
          gstin: first.gstin || first.gst_no || '',
          logoUrl,
          stampUrl
        });
      }
    } catch (e) { console.error('Hotel data', e); }
  };

  const mapApiData = (data) => {
    const nights = parseFloat(data.nights_count || data.nights || 1);
    const charges = parseFloat(data.room_charges || data.charges || 0);
    const rTotal = parseFloat(data.room_total || nights * charges || 0);
    // Balance = gross - advance. The stored balance_amt is 0 for credit stays (the due amount is
    // kept in `credit`), so it cannot be shown as is
    const loadGross = parseFloat(data.gross_amount || data.total_invoice || 0);
    const loadAdv = parseFloat(data.advance_paid || data.total_adv || 0);
    const rawBal = loadGross > 0
      ? loadGross - loadAdv
      : parseFloat(data.balance_amt !== undefined ? data.balance_amt : (data.balance || 0));
    const cleanBalVal = Math.abs(rawBal) < 0.005 ? 0 : rawBal;
    let finalBalStr = cleanBalVal.toFixed(2);
    const initialPayMode = payModeFor(cleanBalVal);
    const isLowPriceApproved = Boolean(
      data.low_price_approved === true ||
      data.low_price_approved === 1 ||
      data.low_price_approved === "1" ||
      data.low_price_approved === "true" ||
      data.is_low_price_approved === 1 ||
      data.is_low_price_approved === true ||
      data.low_price === true ||
      data.low_price === 1 ||
      data.low_price === "1" ||
      data.low_price === "true"
    );
    const origGross = data.original_gross || data.original_room_charge || data.original_gross_amount || data.original_price || data.calculated_gross || data.low_price_amt || data.gross_amount || data.room_charges || 0;

    return {
      ...data,
      low_price_approved: isLowPriceApproved,
      original_gross: origGross,
      reservation_id: data.reservation_id || data.res_id || '',
      invoice_no: data.invoice_no || data.bill_no || 'HOV-0000',
      guest_name: data.check_in_guest_name || data.guest_name || '',
      company_name: data.company_name || data.company || '',
      guest_company: data.cust_gst_company || data.guest_gst_company || data.guest_company || '',
      cust_gst_company: data.cust_gst_company || data.guest_gst_company || data.guest_company || '',
      guest_gst_company: data.guest_gst_company || data.cust_gst_company || data.guest_company || '',
      phone_no: data.guest_phone_no || data.phone_no || '',
      room_number: data.room_number || data.room_no || '',
      booking_guest_name: data.booking_guest_name || '',
      booking_phone_no: data.booking_phone_no || '',
      district_name: data.district_name || data.city_name || data.city || '',
      city_name: data.district_name || data.city_name || data.city || '',
      state: data.state || data.state_name || '',
      company_gst_no: data.guest_gst_no || data.customer_gst_no || data.company_gst_no || data.gst_no || '',
      guest_gst_no: data.guest_gst_no || data.customer_gst_no || data.company_gst_no || data.gst_no || '',
      nights_count: nights,
      room_charges: charges,
      room_total: rTotal,
      extra_total: parseFloat(data.extra_total || 0),
      total_charges: parseFloat(data.total_charges || rTotal || 0),
      gst_amount: parseFloat(data.gst_amount || data.total_tax || 0),
      master_tax_value: parseFloat(data.master_tax_value !== undefined ? data.master_tax_value : (data.gst_rate || 12)),
      gross_amount: parseFloat(data.gross_amount || data.total_invoice || 0),
      advance_paid: parseFloat(data.advance_paid || data.total_adv || 0),
      balance_amt: finalBalStr,
      balance: finalBalStr,
      pax: data.no_of_guests ?? data.pax ?? data.persons ?? 1,
      child: data.child ?? 0,
      trans_mode: initialPayMode,
      pay_mode: initialPayMode,
      ch_out_pay_mode: initialPayMode,
      check_in_date: data.check_in_date || '',
      check_in_time: data.check_in_time || '12:00',
      check_out_date: data.check_out_date || '',
      check_out_time: data.check_out_time || '11:00',
      tcs: parseFloat(data.tcs || data.tcs_05 || 0),
      tds: parseFloat(data.tds || 0),
      commission_amt: parseFloat(data.commission || data.commission_amt || 0),
      commission_percentage: parseFloat(data.comm_per || data.commission_percentage || 0),
      commission_on_gst: parseFloat(data.gst18 || data.gst_18 || data.commission_on_gst || 0),
      total_commission: parseFloat(data.total_commission || 0),
      // commission saved for this record on an earlier Update: show it as the typed amounts
      ...(data.inv_commission !== null && data.inv_commission !== undefined ? {
        comm_amt_edit: String(parseFloat(data.inv_commission || 0)),
        comm_gst_amt_edit: String(parseFloat(data.inv_comm_gst || 0)),
        tcs_amt_edit: String(parseFloat(data.inv_tcs || 0)),
        tds_amt_edit: String(parseFloat(data.inv_tds || 0)),
      } : {}),
      pay_at_hotel: parseFloat(data.pay_at_hotel || data.total_invoice || 0),
      guest_credit_company: data.credit_company || data.guest_credit_company || '',
      bank: typeof data.bank === 'string' ? data.bank : (data.bank !== undefined && data.bank !== null ? String(data.bank) : ''),
      guest_images: Array.isArray(data.guest_images)
        ? data.guest_images.map(imgUrl).filter(Boolean)
        : [],
    };
  };

  const fetchInvoiceData = async () => {
    try {
      const res = await api.get(`api/check-ins/${id}`);
      const reportData = location.state?.reportData || location.state?.formData || {};
      const apiData = res?.data?.data || res?.data || {};
      // Money fields come from the saved check-in (DB), not from the report row the page was opened from:
      // that row is stale after an Update (e.g. it kept the old gross 800 after the room charge became 1200,
      // and the next save sent that old gross back)
      const has = v => v !== undefined && v !== null && v !== '';
      const dbMoney = {};
      if (has(apiData.total_gross)) { dbMoney.gross_amount = apiData.total_gross; dbMoney.total_invoice = apiData.total_gross; }
      if (has(apiData.total_tax)) dbMoney.gst_amount = apiData.total_tax;
      if (has(apiData.total_charges)) { dbMoney.total_charges = apiData.total_charges; dbMoney.room_total = apiData.total_charges; }
      if (has(apiData.no_of_nights)) dbMoney.nights_count = apiData.no_of_nights;
      if (has(apiData.advance_amt)) dbMoney.advance_paid = apiData.advance_amt;
      // "Include Tax" is not stored: room charge x nights equal to the gross means the charge contains the tax
      // (Check Out page rule); equal to the total charges means the tax was added on top
      if (has(apiData.room_charges) && has(apiData.total_gross) && parseFloat(apiData.total_tax || 0) > 0) {
        const tariffTotal = parseFloat(apiData.room_charges) * Math.max(1, parseFloat(apiData.no_of_nights || 1));
        dbMoney.include_tax = Math.abs(tariffTotal - parseFloat(apiData.total_gross)) < 0.05;
      }
      const combined = {
        ...reportData,
        ...apiData,
        ...dbMoney,
        low_price_approved: apiData.low_price_approved !== undefined ? apiData.low_price_approved : reportData.low_price_approved,
        original_gross: apiData.original_gross || apiData.original_room_charge || reportData.original_gross || reportData.original_room_charge || reportData.calculated_gross || reportData.gross_amount || null,
        low_price: apiData.low_price !== undefined ? apiData.low_price : reportData.low_price
      };
      const mapped = mapApiData(combined);
      setFormData(mapped);
      const inv = (mapped.invoice_no || '').trim();
      const isValid = inv && inv !== 'HOV-0000' && inv !== 'HOV-000' && inv !== '0';
      setPrintBill(!!isValid);
    } catch (e) { toast.error('Failed to fetch invoice details'); }
    finally { setLoading(false); }
  };

  const getLogoDataUrl = url => new Promise(resolve => {
    if (!url) return resolve('');
    fetch(url, { mode: 'cors' }).then(r => r.blob()).then(blob => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    }).catch(() => resolve(url));
  });

  // phones (mobile Invoice page / narrow screen): show the invoice inside the page with DOWNLOAD PDF,
  // instead of a new print tab. Desktop keeps the print tab.
  const [mobilePreview, setMobilePreview] = useState(null);
  const isPhone = () => !!location.state?.fromMobileInvoice || window.innerWidth <= 600;
  // phone screen: guest / booking fields use the mobile 2-column layout (pages/mobile/MobileInvoiceModFields)
  const [phoneLayout, setPhoneLayout] = useState(() => window.innerWidth <= 600);
  useEffect(() => {
    const onResize = () => setPhoneLayout(window.innerWidth <= 600);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handlePrint = async () => {
    toast.info('Preparing invoice...', { autoClose: 1500 });
    const logoDataUrl = await getLogoDataUrl(hotelData.logoUrl);
    const stampDataUrl = await getLogoDataUrl(hotelData.stampUrl);
    const guestImages = formData.guest_images || [];
    const content = getInvoiceHTML(formData, { ...hotelData, logoDataUrl, stampDataUrl, guestImages });
    if (isPhone()) { setMobilePreview(content); return; }
    const w = window.open('', '_blank');
    w.document.write(content); w.document.close();
    setTimeout(() => w.print(), 800);
  };

  const handleDownloadPDF = async () => {
    toast.info('Preparing PDF...', { autoClose: 1500 });
    const logoDataUrl = await getLogoDataUrl(hotelData.logoUrl);
    const stampDataUrl = await getLogoDataUrl(hotelData.stampUrl);
    const guestImages = formData.guest_images || [];
    const content = getInvoiceHTML(formData, { ...hotelData, logoDataUrl, stampDataUrl, guestImages });
    const el = document.createElement('div');
    el.innerHTML = content;
    document.body.appendChild(el);
    return html2pdf().from(el).set({
      margin: 0, filename: `Invoice_${formData.invoice_no}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, logging: false, useCORS: true },
      jsPDF: { unit: 'in', format: 'a5', orientation: 'portrait' }
    }).save()
      .then(() => { document.body.removeChild(el); toast.success('PDF Downloaded'); })
      .catch(err => { console.error(err); toast.error('PDF Failed'); document.body.removeChild(el); });
  };

  const cleanBalStr = (val) => {
    const num = parseFloat(val !== undefined ? val : 0);
    if (Math.abs(num) < 0.005) return "0.00";
    const s = num.toFixed(2);
    return s === "-0.00" ? "0.00" : s;
  };

  const handleUpdate = async () => {
    const rawB = formData.balance_amt !== undefined ? formData.balance_amt : (formData.balance || 0);
    const finalB = cleanBalStr(rawB);

    // WALKIN / HOUSE GUEST have no company to bill: a balance left on credit needs the credit company details
    const companyUp = (formData.company_name || '').trim().toUpperCase();
    if (['WALKIN', 'HOUSE GUEST'].includes(companyUp) && payModeFor(finalB) === 'CREDIT') {
      const missing = [
        [formData.guest_credit_company, 'Credit Company'],
        [formData.guest_company, 'Company GST Name'],
        [formData.guest_gst_no, 'Company GST No'],
      ].filter(([v]) => !String(v || '').trim()).map(([, lbl]) => lbl);
      if (missing.length) {
        window.alert(`${companyUp} booking has a balance of ${finalB} on CREDIT.\nPlease fill: ${missing.join(', ')}`);
        return;
      }
    }

    setSaving(true);

    const isLowPrice = Boolean(
      formData.low_price === true ||
      formData.low_price === 1 ||
      formData.low_price === "1" ||
      formData.low_price === "true" ||
      formData.low_price_approved === true ||
      formData.low_price_approved === 1 ||
      formData.low_price_approved === "1" ||
      formData.low_price_approved === "true" ||
      formData.is_low_price_approved === 1 ||
      formData.is_low_price_approved === true
    );

    const totalChargesVal = parseFloat(formData.total_charges || formData.room_charges || formData.charges || formData.gross_amount || 0);
    const roomChargeVal = parseFloat(formData.room_charges || formData.charges || totalChargesVal || 0);
    const grossVal = parseFloat(formData.gross_amount || formData.total_invoice || 0);

    // Hike = how much below the original price the booking was given (original gross - new gross), not the tariff
    const origGrossVal = parseFloat(formData.original_gross || 0);
    const hikePriceVal = isLowPrice && origGrossVal > 0 ? Math.max(0, origGrossVal - grossVal) : 0;
    const hikeStr = hikePriceVal.toFixed(2);
    const roomChargeStr = roomChargeVal.toFixed(2);
    const totalChargesStr = totalChargesVal.toFixed(2);
    const grossStr = grossVal.toFixed(2);

    const bankVal = formData.bank !== undefined && formData.bank !== null ? (typeof formData.bank === 'string' ? formData.bank : String(formData.bank)) : "";

    const updatePayload = {
      ...formData,
      bank: bankVal,
      // DB columns for the nights / adults / child fields
      no_of_nights: parseInt(formData.nights_count, 10) || 1,
      no_of_guests: parseInt(formData.pax, 10) || 1,
      child: parseInt(formData.child, 10) || 0,
      balance_amt: finalB,
      balance: finalB,
      pay_mode: payModeFor(finalB),
      trans_mode: payModeFor(finalB),
      // the Credit Company dropdown edits guest_credit_company; the DB column is credit_company
      credit_company: formData.guest_credit_company || null,
      charges: roomChargeStr,
      room_charges: roomChargeStr,
      total_charges: totalChargesStr,
      gross_amount: grossStr,
      hike_price: hikeStr,
      hike_price_formatted: hikeStr,
      hike_amount: hikeStr,
      price_hike: hikeStr,
      hike: hikeStr,
      hike_tariff: hikeStr,
      tariff_hike: hikeStr,
      hike_gross: hikeStr,
      hike_room_charge: hikeStr,
      // Commission / GST / TCS / TDS: saved for this record only when edited on this page
      // (a typed amount or %); otherwise null so reports keep using the company master %
      ...(commEdited
        ? { inv_commission: commAmt, inv_comm_gst: commGstAmt, inv_tcs: tcsAmt, inv_tds: tdsAmt }
        : { inv_commission: null, inv_comm_gst: null, inv_tcs: null, inv_tds: null }),
    };

    try {
      await api.put(`api/check-ins/${id}`, updatePayload);

      try {
        await api.put(`api/reports/guest-summary/${id}`, updatePayload);
      } catch (eSummary) { }

      const resId = formData.reservation_id || formData.res_id;
      if (resId) {
        try {
          // The reservation's guest is the booking guest, never the check-in guest
          const resPayload = { ...updatePayload };
          delete resPayload.guest_name;
          delete resPayload.phone_no;
          if (formData.booking_guest_name) resPayload.guest_name = formData.booking_guest_name;
          if (formData.booking_phone_no) resPayload.phone_no = formData.booking_phone_no;
          await api.put(`api/reservations/${resId}`, resPayload);
        } catch (eRes) { }
      }

      toast.success('Updated Successfully');
      await fetchInvoiceData();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Update Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCreditCompany = async () => {
    const name = newCreditCompany.trim().toUpperCase();
    if (!name) { toast.error('Please enter a company name'); return; }
    try {
      await api.post('api/credit-companies', { company_name: name });
      toast.success('Credit Company added successfully!');
      // the list is cached: reload it so the new company is in the dropdown
      const list = await fetchCachedMaster('api/credit-companies', true);
      setCreditCompanies(list || []);
      set('guest_credit_company', name);
      setNewCreditCompany('');
      setIsCreditMasterOpen(false);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to add credit company');
    }
  };

  // No Show booking (opened as RES-<id>): delete the booking and its records
  const isNoShowBooking = String(id || '').startsWith('RES-');
  const handleDeleteNoShow = async () => {
    if (!await appConfirm('Delete this No Show booking? Its advances and records will be removed. This cannot be undone.')) return;
    try {
      await api.delete(`api/reports/guest-summary/${id}`);
      toast.success('No Show booking deleted');
      navigate(-1);
    } catch (e) {
      // the API helper shows the server's message (e.g. booking has checked-in rooms)
    }
  };

  const handleDeleteInvoice = async () => {
    if (!await appConfirm('Delete this invoice number?')) return;
    try {
      await api.post(`api/reports/delete-invoice/${id}`);
      toast.success('Invoice Deleted');
      setShowInvButtons(false);
      setPrintBill(false);
      setInvDraft(null);
      await fetchNextInvoice();
      await fetchInvoiceData();
    }
    catch (e) { toast.error('Failed to delete invoice'); }
  };

  const handleUpdateInvoiceNumber = async () => {
    if (!printBill) {
      toast.warning('Please check "Print Bill" to generate/update invoice number');
      return;
    }
    try {
      const currentInv = (formData.invoice_no || '').trim();
      let invToUse = currentInv;
      if (isPlaceholderInv(currentInv)) {
        // no invoice yet: the number shown in the box (Next Invoice No, or what staff typed over it)
        invToUse = (invDraft ?? '').trim() || nextInvoice || 'HOV-2026-00185';
      }
      await api.post(`api/reports/update-invoice-number/${id}`, {
        invoice_no: invToUse,
        print_bill: true
      });
      toast.success('Invoice Number Updated Successfully');
      setShowInvButtons(false);
      setInvDraft(null);
      await fetchNextInvoice();
      await fetchInvoiceData();
    }
    catch (e) { toast.error('Failed to update invoice number'); }
  };

  const getFilteredOptions = (key, rawOptions, valueField) => {
    const companyName = formData.company_name;
    const fallback = rawOptions.map(o => (o[valueField] || o.plan_name || o.name || '').toUpperCase()).filter(Boolean);
    if (!companyName || companies.length === 0) return fallback;
    const matches = companies.filter(c => (c.company_name || '').toUpperCase() === companyName.toUpperCase());
    if (!matches.length) return fallback;
    const splitArr = str => (str || '').split(',').map(x => x.trim()).filter(Boolean);
    const all = matches.flatMap(m => {
      let v = m[key] || '';
      if (!v) {
        if (key.includes('booking')) v = m.booking_types || m.booking_type || '';
        else if (key.includes('room')) v = m.room_types || m.room_type || '';
        else if (key.includes('food_plan') || key.includes('breakfast')) v = m.food_plans || m.breakfast_plans || m.food_plan || '';
      }
      return splitArr(v);
    });
    const unique = [...new Set(all)].map(x => x.toUpperCase());
    return (!unique.length || unique.includes('ALL')) ? fallback : unique;
  };

  if (loading) return (
    <div style={{ background: BG_PAGE, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: CYAN, fontSize: 18 }}>Loading...</div>
    </div>
  );

  /* ── shortcuts ── */
  const F = (lbl, nm, dis = false, opts = null) =>
    <FInput key={nm} label={lbl} name={nm} value={formData[nm]} onChange={set} disabled={dis} options={opts} />;

  const FB = (lbl, nm, badge, dis = false) =>
    <FBadge key={nm} label={lbl} name={nm} badge={badge} value={formData[nm]} onChange={set} disabled={dis} />;

  // Editable night count (digits only); set() recalculates room total / tax / gross
  const nightsField = (
    <FInput key="nights_count" label="No of Nights" name="nights_count" value={formData.nights_count}
      onChange={(nm, v) => set(nm, String(v).replace(/\D/g, ''))} />
  );

  // Commission on the tariff (room charge x nights) at the selected company's percentages
  // (same as ReportController::computeCompanyCommission)
  const commMaster = companies.find(c => (c.company_name || '').toUpperCase() === (formData.company_name || '').toUpperCase());
  const commBase = parseFloat(formData.room_charges || 0) * Math.max(1, parseFloat(formData.nights_count || 1));
  const pct = v => parseFloat(v || 0);
  const r2 = v => Math.round(v * 100) / 100;
  // A percentage typed on the page (stored as text so "0." can be typed) wins over the company master's
  const perText = (key, masterVal) =>
    formData[key] !== undefined && formData[key] !== null ? String(formData[key]) : String(r2(masterVal));
  const commPerTxt = perText('comm_per_edit', pct(commMaster?.commission_percentage));
  const commGstPerTxt = perText('comm_gst_per_edit', pct(commMaster?.gst_on_commission_percentage) || pct(commMaster?.gst_percentage));
  const tcsPerTxt = perText('tcs_per_edit', pct(commMaster?.tcs_percentage));
  const tdsPerTxt = perText('tds_per_edit', pct(commMaster?.tds_percentage));
  const commPer = pct(commPerTxt);
  const commGstPer = pct(commGstPerTxt);
  const tcsPer = pct(tcsPerTxt);
  const tdsPer = pct(tdsPerTxt);
  // An amount typed on the page wins over its %; the % shown is then worked out from that amount
  const typed = k => formData[k] !== undefined && formData[k] !== null;
  const amtOf = (amtKey, base, per) => (typed(amtKey) ? r2(pct(formData[amtKey])) : r2(base * per / 100));
  const commAmt = amtOf('comm_amt_edit', commBase, commPer);
  const commGstAmt = amtOf('comm_gst_amt_edit', commAmt, commGstPer); // GST is on the commission
  const tcsAmt = amtOf('tcs_amt_edit', commBase, tcsPer);
  const tdsAmt = amtOf('tds_amt_edit', commBase, tdsPer);
  const totalCommAmt = r2(commAmt + commGstAmt + tcsAmt + tdsAmt);
  // any commission amount / % typed (or loaded from an earlier save) -> Update saves these amounts
  const commEdited = ['comm_per_edit', 'comm_gst_per_edit', 'tcs_per_edit', 'tds_per_edit',
    'comm_amt_edit', 'comm_gst_amt_edit', 'tcs_amt_edit', 'tds_amt_edit'].some(typed);
  // Amount box editable (% follows) + % box editable (amount follows)
  const commBadge = (label, value, base, perTxt, amtKey, perKey) =>
    <FBadge label={label} name={amtKey}
      value={typed(amtKey) ? formData[amtKey] : value.toFixed(2)}
      badge={typed(amtKey) ? String(base > 0 ? r2(value / base * 100) : 0) : perTxt}
      onChange={(nm, v) => set(nm, String(v).replace(/[^0-9.]/g, ''))}
      onBadgeChange={v => set(perKey, v)} />;

  const companiesOpts = companies.map(c => (c.company_name || '').toUpperCase());
  const creditCompOpts = creditCompanies.map(c => (c.company_name || '').toUpperCase());
  const bookingOpts = getFilteredOptions('booking_types', bookingTypes, 'booking_type');
  const roomTypeOpts = getFilteredOptions('room_types', roomTypes, 'room_type');
  const foodPlanOpts = getFilteredOptions('breakfast_plans', foodPlans, 'food_plan');
  // PAN removed (Voter ID instead); an old record's own value still shows
  const idProofOpts = [...new Set([
    ...(formData.id_proof_type ? [String(formData.id_proof_type).toUpperCase()] : []),
    'AADHAR', 'VOTER ID', 'PASSPORT', 'DL',
  ])];
  const guestImgs = formData.guest_images || [];

  /* shared inline styles */
  const dtInp = { background: BG_FIELD, color: TEXT_CLR, border: `1px solid ${BORDER}`, boxShadow: FIELD_SHADOW, height: '32px', borderRadius: 0, padding: '3px 6px', fontSize: 12, outline: 'none', colorScheme: 'dark' };

  return (
    <>
      <style>{CSS + MOBILE_IM_CSS}</style>
      <div className="im-page">
        <div className="im-inner">

          {/* ── TOP BAR ── 
          <div className="top-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: LABEL_CLR, fontSize: 10, fontWeight: 700 }}>CHECK IN DATE &amp; TIME</span>
              <input type="date" className="top-dt-inp" value={formData.check_in_date || ''} onChange={e => set('check_in_date', e.target.value)} />
              <input type="time" className="top-dt-inp" value={formData.check_in_time || ''} onChange={e => set('check_in_time', e.target.value)} style={{ width: 88 }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: LABEL_CLR, fontSize: 10, fontWeight: 700 }}>CHECK OUT DATE &amp; TIME</span>
              <input type="date" className="top-dt-inp" value={formData.check_out_date || ''} onChange={e => set('check_out_date', e.target.value)} />
              <input type="time" className="top-dt-inp" value={formData.check_out_time || ''} onChange={e => set('check_out_time', e.target.value)} style={{ width: 88 }} />
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
              <button className="btn btn-o-red" onClick={handleDeleteInvoice}>Delete Inv.No</button>
              <button className="btn btn-yellow" onClick={handleUpdateInvoiceNumber}>Update No</button>
              <input value={invBoxValue} onChange={e => onInvBoxChange(e.target.value)}
                style={{ background: 'transparent', border: `1.5px solid ${YELLOW}`, borderRadius: 3,
                  color: YELLOW, fontSize: 15, fontWeight: 700, textAlign: 'center',
                  height: 32, width: 160, outline: 'none', padding: '0 6px' }} />
            </div>
          </div>*/}

          {/* ── Section Header ── */}
          <div className="sec-bar">Invoice Modification Page</div>

          {/* ════════════════ 5-COLUMN GRID ════════════════ */}
          <div className="im-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 237px)', gap: 12, alignItems: 'stretch', padding: 12 }}>

            {phoneLayout && (
              <MobileInvoiceModFields F={F} formData={formData} set={set} dtInp={dtInp} nightsField={nightsField}
                cityField={<FInput label="City Name" name="district_name" value={formData.district_name} onChange={set}
                  options={getFilteredDistricts(formData.state)} freeText />}
                opts={{ idProofOpts, stateList, visitingPurposes, companiesOpts, roomTypeOpts, bookingOpts, foodPlanOpts, citizenshipList, countryList }} />
            )}

            {/* ══ COL 1: Guest personal info ══ */}
            {!phoneLayout && <>
            <div className="im-box" style={{ display: 'flex', flexDirection: 'column', gap: 6.4 }}>
              {F('Room No', 'room_number', true)}
              {F('Booking Guest Name', 'booking_guest_name')}
              {F('Booking Guest Phone No', 'booking_phone_no')}
              {F('Check In Guest Name', 'check_in_guest_name')}
              {/* Check in guest ph no + History */}
              <div className="f-wrap">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="f-label">Check in Guest Ph No</span>
                  <span className="hist-lnk">History</span>
                </div>
                <input className="f-inp" value={formData.guest_phone_no || ''}
                  onChange={e => set('guest_phone_no', e.target.value)} />
              </div>
              {F('ID Proof No', 'id_proof_no')}
              {F('ID Proof Type', 'id_proof_type', false, idProofOpts)}
              {F('State Name', 'state', false, stateList)}
              <FInput label="City Name" name="district_name" value={formData.district_name} onChange={set}
                options={getFilteredDistricts(formData.state)} freeText />
              {F('Address', 'address')}
              {F('Visiting Purpose', 'visiting_purpose', false, visitingPurposes)}
            </div>

            {/* ══ COL 2: Booking meta ══ */}
            <div className="im-box" style={{ display: 'flex', flexDirection: 'column', gap: 6.4 }}>
              {F('Company Name', 'company_name', false, companiesOpts)}
              {F('Booking ID', 'booking_id')}
              {F('Booking Type', 'room_type', false, roomTypeOpts)}
              {F('Room Type', 'booking_type', false, bookingOpts)}
              {F('Food Plan', 'food_plan', false, foodPlanOpts)}
              {F('Citizen Ship', 'citizenship', false, citizenshipList)}
              {F('Country Name', 'country_name', false, countryList)}
              {/* Check In Date + Time */}
              <div className="f-wrap">
                <span className="f-label">Check In Date &nbsp; Time</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="date" style={{ ...dtInp, flex: 1 }} value={formData.check_in_date || ''} onChange={e => set('check_in_date', e.target.value)} />
                  <input type="time" style={{ ...dtInp, width: 82 }} value={formData.check_in_time || ''} onChange={e => set('check_in_time', e.target.value)} />
                </div>
              </div>
              {/* Check Out Date + Time */}
              <div className="f-wrap">
                <span className="f-label">Check Out Date &nbsp; Time</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="date" style={{ ...dtInp, flex: 1 }} value={formData.check_out_date || ''} onChange={e => set('check_out_date', e.target.value)} />
                  <input type="time" style={{ ...dtInp, width: 82 }} value={formData.check_out_time || ''} onChange={e => set('check_out_time', e.target.value)} />
                </div>
              </div>
              {nightsField}
              <div style={{ display: 'flex', gap: 5 }}>
                <div style={{ flex: 1 }}>{F('No of Adults', 'pax')}</div>
                <div style={{ flex: 1 }}>{F('Childs', 'child')}</div>
              </div>
            </div>
            </>}

            {/* ══ COL 3: GST / Reference / Photos / Buttons ══ */}
            <div className="im-col im-box" style={{ display: 'flex', flexDirection: 'column', gap: 6.4 }}>
              {!phoneLayout && F('Company GST Name', 'guest_company')}
              {!phoneLayout && F('Company GST No', 'guest_gst_no')}
              {/* Credit Company + NEW ADD (same as Check-In Update page) */}
              <div style={{ display: 'flex', gap: 5, alignItems: 'flex-end' }}>
                <div style={{ flex: 1, minWidth: 0 }}>{F('Credit Company', 'guest_credit_company', false, creditCompOpts)}</div>
                <button className="btn btn-green" style={{ height: 32, padding: '0 8px', fontSize: 10, whiteSpace: 'nowrap' }}
                  onClick={() => { setNewCreditCompany(''); setIsCreditMasterOpen(true); }}>NEW ADD</button>
              </div>
              {F('Reference Name', 'reference')}
              {F('Remark', 'remark')}

              {/* Hidden File Inputs for ID Proofs */}
              <input
                type="file"
                accept="image/*"
                ref={imageInputRef0}
                style={{ display: 'none' }}
                onChange={(e) => e.target.files[0] && handleImageUpload(0, e.target.files[0])}
              />
              <input
                type="file"
                accept="image/*"
                ref={imageInputRef1}
                style={{ display: 'none' }}
                onChange={(e) => e.target.files[0] && handleImageUpload(1, e.target.files[0])}
              />

              {/* Guest ID Proof 1 */}
              <div className="f-wrap">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="f-label">Guest ID Proof</span>
                  <span className="upload-lnk" onClick={() => imageInputRef0.current?.click()}>Upload</span>
                </div>
                <PhotoBox
                  url={guestImgs[0]}
                  onClickPhoto={(url) => setLightboxImage(url)}
                  onUploadClick={() => imageInputRef0.current?.click()}
                  isUploading={uploadingImg[0]}
                />
              </div>

              {/* Guest ID Proof 2 */}
              <div className="f-wrap">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="f-label">Guest ID Proof</span>
                  <span className="upload-lnk" onClick={() => imageInputRef1.current?.click()}>Upload</span>
                </div>
                <PhotoBox
                  url={guestImgs[1]}
                  onClickPhoto={(url) => setLightboxImage(url)}
                  onUploadClick={() => imageInputRef1.current?.click()}
                  isUploading={uploadingImg[1]}
                />
              </div>

              {/* Action Box Col 3 */}
              <div style={{
                border: `1px solid ${BORDER}`, borderRadius: 0, padding: 8,
                display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4
              }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-red" style={{ flex: 1 }} onClick={() => (location.state?.fromMobileInvoice || location.state?.reportData ? navigate(-1) : navigate('/guest-summary-report'))}>Close</button>
                  <button className="btn btn-green" style={{ flex: 1 }} onClick={handleUpdate} disabled={saving}>
                    {saving ? '...' : 'Update'}
                  </button>
                </div>
                {(() => {
                  const currentInvNo = (formData.invoice_no || '').trim();
                  const hasInvoice = !!(currentInvNo && currentInvNo !== 'HOV-0000' && currentInvNo !== 'HOV-000' && currentInvNo !== '0' && currentInvNo !== 'N/A');
                  return (
                    <button
                      className="btn btn-print"
                      style={{
                        width: '100%',
                        fontWeight: 700,
                        background: hasInvoice ? CYAN : '#4A5568',
                        color: hasInvoice ? '#000' : '#A0AEC0',
                        cursor: hasInvoice ? 'pointer' : 'not-allowed',
                        opacity: hasInvoice ? 1 : 0.65,
                        border: 'none',
                        transition: 'all 0.2s ease'
                      }}
                      disabled={!hasInvoice}
                      onClick={handlePrint}
                    >
                      Print &amp; Download PDF
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* ══ COL 4: Charges & Financial ══ */}
            <div className="im-col im-box" style={{ display: 'flex', flexDirection: 'column', gap: 6.4 }}>
              {/* Room Charge */}
              <div className="f-wrap">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="f-label">Room Charge</span>
                  {Boolean(
                    formData.low_price_approved === true ||
                    formData.low_price_approved === 1 ||
                    formData.low_price_approved === "1" ||
                    formData.low_price_approved === "true" ||
                    formData.is_low_price_approved ||
                    formData.low_price
                  ) && (
                    <span style={{ color: '#E040FB', fontWeight: 'bold', fontSize: '11px', letterSpacing: '0.3px' }}>
                      Loo Price {parseFloat(formData.original_gross || formData.original_room_charge || formData.original_gross_amount || formData.original_price || formData.gross_amount || formData.room_charges || 0).toFixed(0)}/-
                    </span>
                  )}
                </div>
                <input
                  className="f-inp"
                  value={formData.room_charges !== undefined && formData.room_charges !== null ? formData.room_charges : ''}
                  onChange={e => set('room_charges', e.target.value)}
                />
              </div>
              {nightsField}
              {F('Total Room Charges', 'total_charges', true)}
              {FB('Tax', 'gst_amount', `${formData.master_tax_value || 5}%`, true)}

              {/* Gross Amount + Include Tax */}
              <div className="f-wrap">
                <span className="f-label">Gross Amount</span>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <div className="f-ro" style={{ flex: 1 }}>
                    {formData.gross_amount !== undefined && formData.gross_amount !== null && formData.gross_amount !== '' ? formData.gross_amount : 'Defult'}
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <input type="checkbox" checked={!!formData.include_tax}
                      onChange={e => set('include_tax', e.target.checked)}
                      style={{ accentColor: CYAN, width: 12, height: 12 }} />
                    <span style={{ color: '#9c6dff', fontSize: 9, fontWeight: 700 }}>Include Tax</span>
                  </label>
                </div>
              </div>

              {/* Advance + Pay History */}
              <div className="f-wrap">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="f-label">Advance</span>
                  <span className="hist-lnk" onClick={handleOpenAdvModal} style={{ cursor: 'pointer' }}>Pay History</span>
                </div>
                <div className="f-ro">
                  {formData.advance_paid !== undefined && formData.advance_paid !== null && formData.advance_paid !== '' ? formData.advance_paid : 'Defult'}
                </div>
              </div>

              {F('Balance Amount', 'balance_amt', true)}
              {F('Check Out Pay Mode', 'trans_mode', true)}
            </div>

            {/* ══ COL 5: Commission + Buttons ══ */}
            <div className="im-col im-box" style={{ display: 'flex', flexDirection: 'column', gap: 6.4 }}>
              {commBadge('Commission', commAmt, commBase, commPerTxt, 'comm_amt_edit', 'comm_per_edit')}
              {commBadge('Commission', commGstAmt, commAmt, commGstPerTxt, 'comm_gst_amt_edit', 'comm_gst_per_edit')}
              {commBadge('TCS', tcsAmt, commBase, tcsPerTxt, 'tcs_amt_edit', 'tcs_per_edit')}
              {commBadge('TDS', tdsAmt, commBase, tdsPerTxt, 'tds_amt_edit', 'tds_per_edit')}
              <FInput label="Total Commission" value={totalCommAmt.toFixed(2)} disabled />
              {/* Payable to Hotel = Gross Amount - Total Commission (commission + GST + TCS + TDS) */}
              <FInput label="Payble to Hotel" name="pay_at_hotel"
                value={r2(parseFloat(formData.gross_amount || 0) - totalCommAmt).toFixed(2)} disabled />

              {/* Action Box Col 5 */}
              <div ref={invPanelRef} style={{
                border: `1px solid ${BORDER}`, borderRadius: 0, padding: 8,
                display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4, alignItems: 'center'
              }}>
                <div style={{ background: BG_FIELD, border: `1px solid ${BORDER}`, borderRadius: 3, padding: '4px 8px', textAlign: 'center', width: '100%' }}>
                  <input value={invBoxValue}
                    onFocus={() => setShowInvButtons(true)}
                    onClick={() => setShowInvButtons(true)}
                    onChange={e => onInvBoxChange(e.target.value)}
                    style={{ background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: 13, fontWeight: 700, textAlign: 'center', width: '100%' }} />
                </div>

                <label className="chk-lbl" style={{ margin: '2px 0' }}>
                  <input type="checkbox" checked={printBill} onChange={e => setPrintBill(e.target.checked)} />
                  Print Bill
                </label>

                <div className="nxt-inv" style={{ fontSize: 10, textAlign: 'center' }}>
                  Next Invoice No: <span style={{ color: YELLOW, fontWeight: 700 }}>{nextInvoice || formData.invoice_no || 'HOV-2026-00185'}</span>
                </div>

                {/* below the box, so showing them does not move the box */}
                {showInvButtons && (
                  <div style={{ display: 'flex', gap: 6, width: '100%' }}>
                    <button className="btn btn-o-red" style={{ flex: 1 }} onClick={handleDeleteInvoice}>Delete Inv.No</button>
                    <button className="btn btn-pink" style={{ flex: 1, fontSize: 11 }} onClick={handleUpdateInvoiceNumber}>Update No</button>
                  </div>
                )}
                {isNoShowBooking && (
                  <button className="btn" style={{ width: '100%', '--bc': '#1976d2' }} onClick={handleDeleteNoShow}>
                    Delete No Show
                  </button>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* ── LIGHTBOX FULLSCREEN MODAL ── */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            background: 'rgba(0, 0, 0, 0.92)', zIndex: 99999,
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
            <img
              src={lightboxImage}
              alt="Full Screen Guest ID"
              style={{
                maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain',
                borderRadius: 4, border: '2px solid #00d7d7', boxShadow: '0 0 25px rgba(0,215,215,0.4)'
              }}
            />
            <div
              onClick={(e) => { e.stopPropagation(); setLightboxImage(null); }}
              style={{
                position: 'absolute', top: -14, right: -14,
                background: '#d32f2f', color: '#fff', borderRadius: '50%',
                width: 32, height: 32, display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', fontSize: 16, fontWeight: 'bold',
                boxShadow: '0 2px 8px rgba(0,0,0,0.5)'
              }}
            >
              ✕
            </div>
          </div>
        </div>
      )}
      {/* ── ADVANCE HISTORY MODAL ── */}
      {/* CREDIT COMPANY MASTER (NEW ADD) */}
      {isCreditMasterOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 99999, padding: 16
        }}>
          <div style={{
            width: 450, maxWidth: '100%', background: '#0b1120', color: '#e0e6f0',
            border: '1px solid #4D5E69', boxShadow: '0 8px 32px rgba(0,0,0,0.6)', overflow: 'hidden'
          }}>
            <div style={{ background: '#2C8D8D', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>CREDIT COMPANY MASTER</span>
              <span onClick={() => setIsCreditMasterOpen(false)} style={{ cursor: 'pointer', color: '#fff' }}>✕</span>
            </div>
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input className="f-inp" style={{ flex: 1 }} autoFocus placeholder="Company name"
                  value={newCreditCompany}
                  onChange={e => setNewCreditCompany(e.target.value.toUpperCase())}
                  onKeyDown={e => { if (e.key === 'Enter') handleAddCreditCompany(); }} />
                <button className="btn btn-green im-pop-btn" style={{ '--bc': '#00be0d' }} onClick={handleAddCreditCompany}>Add</button>
              </div>
              <div>
                <button className="btn im-pop-btn" style={{ '--bc': '#ff0000', background: '#d32f2f', color: '#fff' }}
                  onClick={() => setIsCreditMasterOpen(false)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* phones: invoice preview (Print & Download PDF) + DOWNLOAD PDF */}
      <MobileInvoicePreview html={mobilePreview} invoiceNo={formData.invoice_no}
        phone={formData.guest_phone_no || formData.booking_phone_no}
        onClose={() => setMobilePreview(null)} onDownload={handleDownloadPDF} />

      {isAdvModalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 99999
        }}>
          <div style={{
            width: 600, maxWidth: '96vw', background: '#0b1120', color: '#e0e6f0',
            border: '1px solid #4D5E69', borderRadius: 0, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
            overflow: 'hidden'
          }}>
            {/* Header */}
            <div style={{ background: '#2C8D8D', padding: '10px 16px', borderBottom: '1px solid #4D5E69', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Advance History</span>
              <span style={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }} onClick={() => setIsAdvModalOpen(false)}>✕</span>
            </div>

            {/* Body */}
            <div style={{ padding: '20px' }}>
              {/* List Table Container */}
              <div style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 15, border: '1px solid #1e2d45', borderRadius: 6 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: '#1a2035', borderBottom: '1px solid #1e2d45' }}>
                      <th style={{ color: '#8899bb', fontWeight: 'bold', padding: '8px', textAlign: 'left' }}>Date &amp; Time</th>
                      <th style={{ color: '#8899bb', fontWeight: 'bold', padding: '8px', textAlign: 'left' }}>Advance Type</th>
                      <th style={{ color: '#8899bb', fontWeight: 'bold', padding: '8px', textAlign: 'left' }}>User Name</th>
                      <th style={{ color: '#8899bb', fontWeight: 'bold', padding: '8px', textAlign: 'left' }}>Mode</th>
                      <th style={{ color: '#8899bb', fontWeight: 'bold', padding: '8px', textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {advLoading && advHistory.length === 0 ? (
                      <tr><td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#8899bb' }}>Loading history...</td></tr>
                    ) : advHistory.length === 0 ? (
                      <tr><td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#8899bb' }}>No history found</td></tr>
                    ) : (
                      advHistory.map((h, i) => (
                        <tr key={h.id || i} style={{ borderBottom: '1px solid #1e2d45' }}>
                          <td style={{ color: '#e0e6f0', padding: '6px 8px' }}>
                            {dayjs(h.date || h.created_at).format("DD-MM-YYYY")} <span style={{ color: '#8899bb' }}>{h.time || ''}</span>
                          </td>
                          <td style={{ color: '#ffb74d', padding: '6px 8px', fontWeight: 500 }}>
                            {String(h.advance_type || 'ROOM ADVANCE').toUpperCase()}
                          </td>
                          <td style={{ color: '#00e5ff', padding: '6px 8px', fontWeight: 500 }}>
                            {h.reserved_username || h.reserved_by || h.user_name || h.username || h.user || h.created_by || ''}
                          </td>
                          <td style={{ color: '#4B90FC', padding: '6px 8px', fontWeight: 500 }}>{h.pay_mode || 'CASH'}</td>
                          <td style={{ color: '#16a34a', padding: '6px 8px', fontWeight: 'bold', textAlign: 'right' }}>
                            ₹{parseFloat(h.advance_amount || h.amount || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Total Collected */}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 4px', marginBottom: 20 }}>
                <span style={{ color: '#8faac8', fontSize: 12, fontWeight: 'bold' }}>TOTAL COLLECTED:</span>
                <span style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                  ₹{advHistory.reduce((acc, curr) => acc + parseFloat(curr.advance_amount || curr.amount || 0), 0).toFixed(2)}
                </span>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  className="im-pop-btn"
                  onClick={() => setIsAdvModalOpen(false)}
                  style={{
                    '--bc': '#ff0000', flex: 1, background: '#e91e63', color: '#fff', border: 'none',
                    borderRadius: 4, padding: '8px', fontSize: 12, fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default InvoiceModification;
