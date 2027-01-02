import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress, Dialog, Button } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { colorBtn } from "./mobileButton";
import { getImageUrl } from "../../utils/getImageUrl";
import { whatsappReceipt, receiptPreviewHtml, downloadReceiptPdf } from "./mobileReceipt";
import { fInp, fRo, dlgPaper, dlgHead, Row, isRefundRow, refundIdOf, MobileTxnChooser, MobileVoucher, MobileNewReceipt } from "./MobileTxnPopups";
import { appConfirm } from "../../components/common/ConfirmDialog";
import { accountLabel } from "../../utils/refundAccounts";

const api = new API();

// Mobile "Day Amount Transaction" list (Mobile App menu, phones only).
// Same rows as the web Day Amount Transactions page (api/day-amount-transactions?date=) with the
// same options: tap a row to select, tap again to open them (the web double click).
//  - normal rows: Transactions Edit Page | Vocher (refund) | Receipt | Print
//  - REFUND rows: their own voucher (update / delete)
//  - user role: the receipt only; admin role: blocked when Masters > Admin Access says so
//  - edit form: new receipt amount / mode / payment type / tariff by / time / account (PUT), delete
//  - beverages rows (STK-): pay mode and UPI account only (stock-sales/{id}/pay-mode)
//  - No Show credit rows (NS-): not editable here (same as web)
const MODES = ["cash", "upi", "card", "credit", "bank", "cheque"];
const TOTAL_COLS = [...MODES, "refund"];
// header summary (same numbers as the web header): rounded like the web
const SUM_ROWS = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["credit", "Credit"], ["bank", "Bank"], ["cheque", "Cheque"], ["total", "Total"]];
const REFUND_FILTER = "__REFUND__";
const rnd = (v) => Math.round(parseFloat(v || 0) || 0).toLocaleString("en-IN");
const num = (v) => (parseFloat(v || 0) || 0).toFixed(2);
const isBevRow = (r) => String(r?.id || "").startsWith("STK-");
const isServiceRow = (r) => !!r?.guest_additional_service_id || up(r?.adv_type) === "EXTRA";
const up = (s) => String(s || "").trim().toUpperCase();

const COLS = [
  ["Booking ID", (r) => r.booking_id || "-", "left"],
  ["Room Shift", (r) => r.shifted_from || "-"],
  ["Room No", (r) => (up(r.payment_type).includes("RESERVATION") ? "-" : r.room_number)],
  ["Guest Name", (r) => r.check_in_guest_name || r.guest_name, "left"],
  ["Payment Type", (r) => r.payment_type || r.adv_type, "left"],
  ["Cash", (r) => num(r.cash), "right"],
  ["UPI", (r) => num(r.upi), "right"],
  ["Card", (r) => num(r.card), "right"],
  ["Credit", (r) => num(r.credit), "right"],
  ["Bank", (r) => num(r.bank), "right"],
  ["Cheque", (r) => num(r.cheque), "right"],
  ["Refund", (r) => num(r.refund), "right"],
  ["Account", accountLabel],
  ["Company", (r) => r.company_name, "left"],
  ["Date", (r) => (r.date ? dayjs(String(r.date).slice(0, 10)).format("DD-MM-YYYY") : "")],
  ["Time", (r) => (r.time ? dayjs(`2024-01-01T${r.time}`).format("hh:mm A") : "")],
  ["User", (r) => r.tariff_by || r.user_name],
  ["Receipt No", (r) => r.receipt_no || "-", "left"],
];

export default function MobileDayTransactionList() {
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [reload, setReload] = useState(0);
  // header (same as web): Today / This Month / range TOTAL summary, view buttons, from - to range, refund / UPI filters
  const [summary, setSummary] = useState(null);
  const [rangeSum, setRangeSum] = useState(null);
  const [period, setPeriod] = useState(null);   // today | yesterday | this_month (view buttons)
  const [from, setFrom] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(dayjs().endOf("month").format("YYYY-MM-DD"));
  const [rangeOn, setRangeOn] = useState(false); // list shows the from - to range
  const [filter, setFilter] = useState(null);
  const [kind, setKind] = useState("");          // "" = all | bev | service (same list as web)
  const [showSum, setShowSum] = useState(false); // PERIOD table: only after DETAILS is tapped

  const [users, setUsers] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [payModes, setPayModes] = useState([]);
  const [edit, setEdit] = useState(null); // normal row being edited
  const [bev, setBev] = useState(null);   // beverages row being edited
  const [chooseRow, setChooseRow] = useState(null);   // row options popup
  const [voucherRow, setVoucherRow] = useState(null); // refund voucher popup
  const [receiptRow, setReceiptRow] = useState(null); // new payment receipt popup
  const [services, setServices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [hotelData, setHotelData] = useState({});
  const [waBusy, setWaBusy] = useState(false);

  // only admin / super admin can UPDATE / DELETE (same as web)
  const role = (() => {
    let v = localStorage.getItem("role") || "";
    try { v = JSON.parse(localStorage.getItem("user") || "{}")?.role || v; } catch (e) { /* keep */ }
    return String(v).toLowerCase().replace(/[\s_]/g, "");
  })();
  const canEdit = role === "admin" || role === "superadmin";
  // ADMIN role: row options only when ticked in Masters > Admin Access (blocked until the setting is loaded)
  const [rowBlocked, setRowBlocked] = useState(role === "admin");
  useEffect(() => {
    if (role !== "admin") return;
    api.get("api/admin-access", null, true)
      .then((res) => setRowBlocked((res?.data?.hidden || []).includes("dat-row-edit")))
      .catch(() => setRowBlocked(false));
  }, [role]);

  useEffect(() => {
    api.get("api/users").then((res) => {
      const d = res?.data?.data || res?.data || [];
      setUsers(Array.isArray(d) ? d : (d.users || d.list || []));
    }).catch(() => {});
    api.get("api/account-names").then((res) => {
      const d = res?.data?.data || res?.data || [];
      setAccounts(Array.isArray(d) ? d : []);
    }).catch(() => {});
    api.get("api/additional-services").then((res) => {
      const d = res?.data?.data || res?.data || [];
      setServices(Array.isArray(d) ? d : []);
    }).catch(() => {});
    // hotel header of the cash receipt (same as web)
    api.get("api/hotels").then((res) => {
      const list = res?.data?.data || res?.data || [];
      const h = Array.isArray(list) ? list[0] : list;
      if (h) {
        setHotelData({
          name: (h.name || '').toUpperCase(), address: h.address || '', email: h.email || '',
          phone: h.phone || h.contact || '', gstin: h.gstin || h.gst_no || '',
          logoUrl: h.logo ? getImageUrl(h.logo) : '',
        });
      }
    }).catch(() => {});
  }, []);

  // receipt: guest name / room as the web edit form fills them
  const receiptData = (row = edit) => ({
    ...row,
    room_number: row?.room_number || "N/A",
    guest_name: row?.check_in_guest_name || row?.guest_name || "N/A",
  });
  // PRINT: show the receipt here (in the page), DOWNLOAD there saves it as a PDF
  const [preview, setPreview] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const openPreview = async (row = edit) => {
    const data = receiptData(row);
    setPreview({ data, html: await receiptPreviewHtml(data, hotelData) });
  };
  const doPdf = async () => {
    setPdfBusy(true);
    try { await downloadReceiptPdf(preview.data, hotelData); } finally { setPdfBusy(false); }
  };
  const doWhatsApp = async () => {
    setWaBusy(true);
    // from the receipt preview use the previewed row, otherwise the row open in the edit form
    try { await whatsappReceipt(preview?.data || receiptData(), hotelData); } finally { setWaBusy(false); }
  };

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 500);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoading(true);
    setSelected(null);
    // search: guest / room (same as web: a room number stays on the chosen date)
    const url = query
      ? (/^\d+$/.test(query)
        ? `api/day-amount-transactions/search?guest_name=${encodeURIComponent(query)}&date=${date}`
        : `api/day-amount-transactions/search?guest_name=${encodeURIComponent(query)}`)
      : rangeOn && from && to && from <= to
        ? `api/day-amount-transactions?from=${from}&to=${to}`
        : period
          ? `api/day-amount-transactions?period=${period}`
          : `api/day-amount-transactions?date=${date}`;
    api.get(url)
      .then((res) => { if (alive) { const d = res?.data?.data || res?.data || []; setRows(Array.isArray(d) ? d : []); } })
      .catch(() => { if (alive) setRows([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [date, query, reload, period, rangeOn, from, to]);

  // header summary: the chosen day + this month (same API as web), and the from - to range TOTAL row
  useEffect(() => {
    if (!date) return;
    let alive = true;
    api.get(`api/day-amount-transactions/summary?date=${date}`)
      .then((res) => { if (alive) setSummary(res?.data || null); }).catch(() => {});
    return () => { alive = false; };
  }, [date, reload]);
  useEffect(() => {
    if (!from || !to || from > to) return;
    let alive = true;
    api.get(`api/day-amount-transactions/summary?date=${to}&month_from=${from}`)
      .then((res) => { if (alive) setRangeSum(res?.data?.this_month || null); }).catch(() => {});
    return () => { alive = false; };
  }, [from, to, reload]);

  // REFUND / <account> UPI rows of the header: list only those (tap again = all)
  const byButton = filter === REFUND_FILTER
    ? rows.filter((r) => parseFloat(r.refund || 0) > 0)
    : filter
      ? rows.filter((r) => parseFloat(r.upi || 0) > 0 && up(r.account_name) === filter)
      : rows;
  // BEVERAGES / ADDITIONAL SERVICES list
  const shown = kind === "bev" ? byButton.filter(isBevRow) : kind === "service" ? byButton.filter(isServiceRow) : byButton;
  const total = (k) => shown.reduce((s, r) => s + (parseFloat(r[k] || 0) || 0), 0);

  // a filter is on: the first column of the PERIOD table adds up only the listed rows (same as web)
  const daySum = !filter && !kind ? summary?.today : {
    ...Object.fromEntries(TOTAL_COLS.map((k) => [k, total(k)])),
    total: MODES.reduce((s, k) => s + total(k), 0),
    accounts: shown.reduce((m, r) => { const k = up(r.account_name); return k ? { ...m, [k]: (m[k] || 0) + (parseFloat(r.upi) || 0) } : m; }, {}),
  };

  const todayStr = dayjs().format("YYYY-MM-DD");
  const pickView = (p) => {
    setSearch(""); setQuery(""); setRangeOn(false); setPeriod(p);
    setDate(p === "yesterday" ? dayjs().subtract(1, "day").format("YYYY-MM-DD") : todayStr);
  };
  const dayLabel = period === "yesterday" ? "YESTERDAY" : date === todayStr ? "TODAY" : dayjs(date).format("DD-MM-YYYY");

  // the row as the edit form / receipt uses it
  const editRow = (item) => {
    const amt = MODES.reduce((s, k) => s + (parseFloat(item[k]) || 0), 0) + (parseFloat(item.refund) || 0);
    // REFUND rows keep their mode in the bank field
    const mode = isRefundRow(item) && /^[A-Z]+$/i.test(item.bank_id || "")
      ? up(item.bank_id)
      : (MODES.find((k) => (parseFloat(item[k]) || 0) > 0) || "cash").toUpperCase();
    const user = users.find((u) => up(u.name) === up(item.tariff_by) || up(u.name) === up(item.user_name))?.name
      || item.tariff_by || item.user_name || "ADMIN";
    const isCheckoutPay = up(item.payment_type).includes("CHECKOUT");
    return {
      ...item,
      // what was actually paid (Extra Person etc. keep the full service charge in old_amount)
      old_amount: amt > 0 ? amt.toFixed(2) : (item.old_amount || "0.00"),
      old_pay_mode: item.old_pay_mode || mode,
      new_receipt_amount: isCheckoutPay && amt > 0 ? amt.toFixed(2) : "",
      // start on the row's own mode, so changing only the time/user keeps CREDIT as CREDIT
      trans_mode: amt > 0 ? mode : "",
      adv_type: up(item.payment_type || item.adv_type),
      tariff_by: up(user),
      account_name: item.account_name || "",
      date: String(item.date || "").slice(0, 10),
    };
  };

  const openEdit = (item) => {
    const id = String(item?.id || "");
    if (item?.is_no_show || id.startsWith("NS-")) {
      toast.info("No Show credit row: change it from the reservation / Invoice Modification.");
      return;
    }
    if (id.startsWith("STK-")) {
      const mode = up(item.old_pay_mode || "CASH");
      setBev({ ...item, pay_mode: mode, account_name: mode === "UPI" ? (item.account_name || "") : "" });
      return;
    }
    api.get(item.company_name ? `api/payment-modes?company_name=${encodeURIComponent(item.company_name)}` : "api/payment-modes")
      .then((res) => setPayModes(res?.data?.data || res?.data || [])).catch(() => {});
    setEdit(editRow(item));
  };

  // time "HH:mm:ss" <-> 12-hour parts (hh, mm, AM/PM)
  const timeParts = (t) => {
    const [H = 0, M = 0] = String(t || "00:00").split(":").map((v) => parseInt(v, 10) || 0);
    return { h: String(H % 12 === 0 ? 12 : H % 12).padStart(2, "0"), m: String(M).padStart(2, "0"), ap: H >= 12 ? "PM" : "AM" };
  };
  const setTimePart = (key, val) => setEdit((x) => {
    const p = { ...timeParts(x?.time), [key]: val };
    let H = parseInt(p.h, 10) % 12;
    if (p.ap === "PM") H += 12;
    return { ...x, time: `${String(H).padStart(2, "0")}:${p.m}:00` };
  });

  // second tap on a row (the web double click)
  const openRow = (r) => {
    const plain = /^\d+$/.test(String(r?.id || ""));
    // user role: the receipt only
    if (!canEdit) {
      if (!plain) { toast.info("No receipt for this row"); return; }
      openPreview(editRow(r));
      return;
    }
    if (rowBlocked) { toast.info("No access to edit transactions"); return; }
    if (plain && isRefundRow(r) && refundIdOf(r)) { setVoucherRow(r); return; }
    if (!plain || isRefundRow(r)) { openEdit(r); return; }
    setChooseRow(r);
  };
  const afterSave = () => { setVoucherRow(null); setReceiptRow(null); setReload((n) => n + 1); };

  const tapRow = (idx, r) => {
    if (selected === idx) openRow(r);
    else setSelected(idx);
  };

  // Credit Clearance receipts: only the super admin can update them (same as web)
  const blockUpdate = up(edit?.payment_type || edit?.adv_type) === "CREDIT CLEARANCE" && role !== "superadmin";

  const saveEdit = async () => {
    if (!edit || !canEdit || blockUpdate) return;
    const mode = up(edit.trans_mode);
    if (!mode) { toast.error("Select Trans. Mode"); return; }
    const amountStr = String(edit.new_receipt_amount || "").replace(/[^0-9.]/g, "");
    const amount = parseFloat(amountStr || 0);
    if (!amountStr || amount <= 0) { toast.error("Please enter a valid receipt amount greater than 0"); return; }
    const payload = {
      ...edit,
      cash: 0, upi: 0, card: 0, credit: 0, bank: 0, cheque: 0,
      user_name: up(edit.tariff_by || edit.user_name),
      tariff_by: up(edit.tariff_by),
      adv_type: edit.adv_type,
      old_amount: amount.toFixed(2),
      old_pay_mode: mode,
      receipt_no: `RCP-${String(edit.id).padStart(4, "0")}-${mode} ${amount}/-`,
      payment_type: edit.adv_type,
      date: String(edit.date || "").slice(0, 10),
      receipt_date: undefined,
    };
    if (isRefundRow(edit)) {
      // a refund stays a refund (never a received-money column) and keeps its VOC number
      payload.refund = amount;
      payload.payment_type = "REFUND";
      delete payload.receipt_no;
    } else {
      payload[mode.toLowerCase()] = amount;
    }
    setBusy(true);
    try {
      await api.put(`api/day-amount-transactions/${edit.id}`, payload);
      toast.success("Transaction updated successfully");
      setEdit(null);
      setReload((n) => n + 1);
    } catch (e) {
      // the API helper already shows the server's message
      if (!e?.response?.data?.message) toast.error("Update failed");
    } finally {
      setBusy(false);
    }
  };

  const deleteEdit = async () => {
    if (!edit || !canEdit || !await appConfirm("Are you sure you want to delete this transaction?")) return;
    setBusy(true);
    try {
      await api.delete(`api/day-amount-transactions/${edit.id}`);
      toast.success("Transaction deleted successfully");
      setEdit(null);
      setReload((n) => n + 1);
    } catch (e) {
      toast.error("Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const saveBev = async () => {
    if (!bev || !canEdit) return;
    if (bev.pay_mode === "UPI" && !bev.account_name) { toast.error("Select the UPI account"); return; }
    setBusy(true);
    try {
      await api.put(`api/stock-sales/${String(bev.id).replace("STK-", "")}/pay-mode`,
        { pay_mode: bev.pay_mode, account_name: bev.pay_mode === "UPI" ? bev.account_name : null });
      toast.success("Beverages payment updated");
      setBev(null);
      setReload((n) => n + 1);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Update failed");
    } finally {
      setBusy(false);
    }
  };

  // payment type options (same lists as the web edit form)
  const typeOptions = (() => {
    const original = up(edit?.payment_type);
    const isExtra = ["EXTRA", "DAMAGE", "SERVICES", "EARLY"].some((w) => original.includes(w));
    const serviceNames = services.map((x) => up(x.service_name)).filter(Boolean);
    const opts = isExtra
      ? serviceNames.length ? [...serviceNames] : ["ADDITIONAL SERVICES", "EXTRA BED", "EXTRA TV", "EXTRA PERSON", "EARLY CHECK-IN CHARGES", "LOCK DAMAGE"]
      : ["ROOM ADVANCE", "RESERVATION ADV", "RESERVATION UPDATE ADVANCE", "CHECK PAY"];
    if (edit?.adv_type && !opts.includes(edit.adv_type)) opts.push(edit.adv_type);
    return opts;
  })();
  const modeOptions = [...new Set([
    ...payModes.map((m) => up(m.mode_name || m.name || m.option_name || (typeof m === "string" ? m : ""))),
    "CASH", "UPI", "CARD", "CREDIT",
  ])].filter(Boolean);
  const userOptions = [...new Set([...users.map((u) => up(u.name)), up(edit?.tariff_by)])].filter(Boolean);
  const accountOptions = (cur) => [...new Set([...accounts.map((a) => (a.account_name || "").trim()), cur].filter(Boolean))];

  // ---------- styles ----------
  const th = { px: '8px', py: '7px', fontSize: '12px', fontWeight: 'bold', color: '#7cc3ff', whiteSpace: 'nowrap', borderBottom: '1px solid #1d5680', bgcolor: '#0a1c2a', position: 'sticky', top: 0, zIndex: 1 };
  const td = { px: '8px', py: '7px', fontSize: '12px', color: '#ffffff', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(124,195,255,0.15)' };

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1.5, boxSizing: 'border-box' }}>
      {/* header summary (same as web): Today | This Month | from - to TOTAL; user role sees the day only */}
      <Box sx={{ border: '1.5px solid #1d5680', borderRadius: '4px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: '6px', bgcolor: '#0a1c2a', ...(showSum ? { borderBottom: '1px solid #1d5680' } : {}) }}>
          <Typography sx={{ color: '#ffd700', fontWeight: 'bold', fontSize: '14px', flex: 1, minWidth: 0 }}>
            Day Amount Transactions Report
          </Typography>
          {/* the PERIOD table opens only from this button */}
          <Button onClick={() => setShowSum((v) => !v)}
            sx={{ ...colorBtn(showSum ? '#ffb300' : '#0eceff', '28px'), flex: 'none', px: 1.25, fontSize: '11.5px', color: showSum ? '#ffd166' : '#ffffff' }}>
            {showSum ? 'Hide' : 'Details'}
          </Button>
        </Box>
        {showSum && (() => {
          const cols = canEdit
            ? [[dayLabel, daySum], ['THIS MONTH', summary?.this_month], [`TOTAL\n${dayjs(from).format('DD-MM')} TO ${dayjs(to).format('DD-MM')}`, rangeSum]]
            : [[dayLabel, daySum]];
          const grid = { display: 'grid', gridTemplateColumns: `minmax(0, 1.35fr) repeat(${cols.length}, minmax(0, 1fr))` };
          const c = { px: '6px', py: '5px', fontSize: '12px', color: '#ffffff', textAlign: 'right', fontVariantNumeric: 'tabular-nums', borderTop: '1px solid rgba(124,195,255,0.12)' };
          const lab = { ...c, textAlign: 'left', color: '#dfe8f4' };
          const tot = (i) => (i === 2 ? { color: '#ffd700' } : {});
          const filterRow = (key, label, get) => {
            const on = filter === key;
            return (
              <Box key={key} sx={grid}>
                <Box sx={{ ...lab, py: '4px' }}>
                  <Box component="button" type="button" onClick={() => { setFilter(on ? null : key); setSelected(null); }}
                    sx={{
                      width: '100%', border: on ? '1px solid #7cc3ff' : '1px solid #2a5d8a', borderRadius: 0, cursor: 'pointer',
                      px: '2px', py: '3px', fontSize: '10.5px', fontWeight: 'bold', fontFamily: 'inherit', whiteSpace: 'nowrap',
                      overflow: 'hidden', textOverflow: 'ellipsis', color: on ? '#ffffff' : '#00d7d7',
                      background: on ? 'linear-gradient(180deg, #2f8fe0 0%, #1561a8 100%)' : 'linear-gradient(180deg, #16365a 0%, #0c2038 100%)',
                      boxShadow: on ? '0 0 8px rgba(75,144,252,0.75)' : 'none',
                    }}>
                    {label}
                  </Box>
                </Box>
                {cols.map(([h, s], i) => <Box key={h} sx={{ ...c, fontWeight: 'bold', ...tot(i) }}>{rnd(get(s))}</Box>)}
              </Box>
            );
          };
          return (
            <>
              <Box sx={{ ...grid, bgcolor: '#0b1120' }}>
                <Box sx={{ ...lab, color: '#00d7d7', fontWeight: 'bold', fontSize: '11px', borderTop: 0 }}>PERIOD</Box>
                {cols.map(([h], i) => (
                  <Box key={h} sx={{ ...c, color: i === 2 ? '#ffd700' : '#00d7d7', fontWeight: 'bold', fontSize: '10.5px', borderTop: 0, lineHeight: 1.2, whiteSpace: 'pre-line' }}>{h}</Box>
                ))}
              </Box>
              {SUM_ROWS.map(([k, l]) => (
                <Box key={k} sx={{ ...grid, ...(k === 'total' ? { bgcolor: 'rgba(255,215,0,0.06)' } : {}) }}>
                  <Box sx={{ ...lab, ...(k === 'total' ? { color: '#ffd700', fontWeight: 'bold' } : {}) }}>{l}</Box>
                  {cols.map(([h, s], i) => (
                    <Box key={h} sx={{ ...c, ...tot(i), ...(k === 'total' ? { fontWeight: 'bold', color: '#ffd700' } : {}) }}>{rnd(s?.[k])}</Box>
                  ))}
                </Box>
              ))}
              {filterRow(REFUND_FILTER, 'REFUND', (s) => s?.refund)}
              {accounts.map((a) => {
                const key = up(a.account_name);
                return key ? filterRow(key, `${a.account_name} UPI`, (s) => s?.accounts?.[key]) : null;
              })}
            </>
          );
        })()}
      </Box>

      {/* view buttons, each its own colour (This Month view: admin only, same as web); all bright; the one shown is bold with a white edge */}
      <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
        {[...(canEdit ? [['this_month', 'This Month', '#df27ff']] : []), ['yesterday', 'Yesterday', '#ff5e06'], ['today', 'Today', '#00be0d']].map(([p, l, c]) => {
          const on = !rangeOn && !query && (period === p || (!period && p === 'today' && date === todayStr));
          return (
            <Button key={p} onClick={() => pickView(p)}
              sx={{ ...colorBtn(c, '34px'), px: 0.5, fontSize: '12.5px', fontWeight: on ? 700 : 600, ...(on ? { borderColor: 'rgba(255,255,255,0.75)' } : {}) }}>
              {l}
            </Button>
          );
        })}
      </Box>

      {/* date + search and the from - to range: four boxes of one design, two per row (user role: search only, same as web) */}
      <style>{`
        .mdl-f { height: 38px; width: 100%; min-width: 0; box-sizing: border-box; padding: 0 8px; border: 1.5px solid #4a9fd8; border-radius: 0;
          background: #0b2230; color: #ffffff; color-scheme: dark; outline: none;
          font: bold 14px "Roboto", "Helvetica", "Arial", sans-serif; letter-spacing: 0.3px; }
        .mdl-f::placeholder { color: #8faac8; opacity: 1; }
        .mdl-f:focus { border-color: #7cc3ff; box-shadow: 0 0 6px rgba(124,195,255,0.5); }
        .mdl-f.on { border-color: #00be0d; }
        .mdl-f[type=date] { padding: 0 6px; }
        .mdl-f::-webkit-datetime-edit, .mdl-f::-webkit-datetime-edit-fields-wrapper { font: bold 14px "Roboto", "Helvetica", "Arial", sans-serif; letter-spacing: 0.3px; }
        .mdl-f::-webkit-calendar-picker-indicator {
          width: 20px; height: 20px; padding: 0; margin: 0; cursor: pointer; opacity: 1;
          background: no-repeat center / 20px 20px url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%237cc3ff' d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 16h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'/></svg>");
        }
      `}</style>
      <Box sx={{ display: 'grid', gridTemplateColumns: canEdit ? 'minmax(0, 5fr) minmax(0, 7fr)' : '1fr', gap: 1, mb: 1.5 }}>
        {canEdit && (
          <input className="mdl-f" type="date" value={date} max={todayStr}
            onChange={(e) => { if (e.target.value) { setPeriod(null); setRangeOn(false); setDate(e.target.value); } }} />
        )}
        <input className="mdl-f" placeholder="GUEST / ROOM" value={search} onChange={(e) => setSearch(e.target.value)} />
        {/* ALL / BEVERAGES / ADDITIONAL SERVICES (same as web) */}
        <select className={`mdl-f${kind ? ' on' : ''}`} value={kind} title="Show" style={{ gridColumn: '1 / -1' }}
          onChange={(e) => { setKind(e.target.value); setSelected(null); }}>
          <option value="">ALL</option>
          <option value="bev">BEVERAGES</option>
          <option value="service">ADDITIONAL SERVICES</option>
        </select>
        {/* from - to: TOTAL of the Details table, and the list when changed (admin only, same as web) */}
        {canEdit && (
          <>
            <input className={`mdl-f${rangeOn ? ' on' : ''}`} type="date" value={from} max={to} title="From"
              onChange={(e) => { if (e.target.value) { setFrom(e.target.value); setPeriod(null); setRangeOn(true); } }} />
            <input className={`mdl-f${rangeOn ? ' on' : ''}`} type="date" value={to} min={from} title="To"
              onChange={(e) => { if (e.target.value) { setTo(e.target.value); setPeriod(null); setRangeOn(true); } }} />
          </>
        )}
      </Box>

      <Box sx={{ border: '1.5px solid #1d5680', borderRadius: '4px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)' }}>
        <Box sx={{ overflow: 'auto', maxHeight: 'calc(100vh - 210px)', WebkitOverflowScrolling: 'touch' }}>
          <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: '100%' }}>
            <thead>
              <tr>{COLS.map(([h]) => <Box component="th" key={h} sx={th}>{h}</Box>)}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 4 }}><CircularProgress size={22} sx={{ color: '#7cc3ff' }} /></Box></tr>
              ) : shown.length === 0 ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 3, color: '#8faac8' }}>No data available</Box></tr>
              ) : (
                <>
                  {shown.map((r, idx) => {
                    const typeColor = isBevRow(r) ? '#ffba00' : isServiceRow(r) ? '#5cff60' : null;
                    return (
                      <Box component="tr" key={`${r.id}-${idx}`} onClick={() => tapRow(idx, r)}
                        sx={{ cursor: 'pointer', '& td': selected === idx ? { bgcolor: '#FF4D4D', fontWeight: 'bold' } : {} }}>
                        {COLS.map(([h, get, align]) => (
                          <Box component="td" key={h}
                            sx={{ ...td, textAlign: align || 'center', ...(h === 'Payment Type' && typeColor && selected !== idx ? { color: typeColor } : {}) }}>
                            {get(r) ?? ''}
                          </Box>
                        ))}
                      </Box>
                    );
                  })}
                  <tr>
                    {COLS.map(([h], i) => (
                      <Box component="td" key={h} sx={{ ...td, color: '#ffba00', fontWeight: 'bold', textAlign: i < 5 ? 'left' : 'right', bgcolor: 'rgba(255,186,0,0.07)' }}>
                        {i === 0 ? 'TOTAL' : (TOTAL_COLS.includes(h.toLowerCase()) ? total(h.toLowerCase()).toFixed(2) : '')}
                      </Box>
                    ))}
                  </tr>
                </>
              )}
            </tbody>
          </Box>
        </Box>
        {shown.length > 0 && (
          <Typography sx={{ color: '#8faac8', fontSize: '11px', textAlign: 'center', py: '5px', borderTop: '1px solid #1d5680' }}>
            {canEdit ? 'Double tap a row for Edit / Vocher / Receipt / Print' : 'Double tap a row for the receipt'}
          </Typography>
        )}
      </Box>

      {/* normal transaction edit (same fields as the web edit page) */}
      <style>{`
        .MuiDialog-paper.mdt-dlg { border: 1.5px solid #1d5680 !important; border-radius: 4px !important; outline: none !important; box-shadow: 0 0 8px rgba(29,86,128,0.45) !important; }
        .MuiDialog-paper.mdt-dlg input.mdt-date { background: #223344 !important; color: #ffffff !important; -webkit-text-fill-color: #ffffff; }
        .MuiDialog-paper.mdt-dlg input.mdt-date::-webkit-calendar-picker-indicator {
          width: 20px; height: 20px; padding: 0; margin: 0; cursor: pointer; opacity: 1; filter: none !important;
          background: no-repeat center / 20px 20px url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%23ffffff' d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 16h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'/></svg>");
        }
      `}</style>
      <MobileTxnChooser item={chooseRow} onClose={() => setChooseRow(null)}
        onEdit={openEdit} onVoucher={setVoucherRow} onReceipt={setReceiptRow} onPrint={(r) => openPreview(editRow(r))} />
      <MobileVoucher item={voucherRow} onClose={() => setVoucherRow(null)} onSaved={afterSave} onNoVoucher={openEdit} />
      <MobileNewReceipt item={receiptRow} onClose={() => setReceiptRow(null)} onSaved={afterSave} />

      <Dialog open={!!edit} onClose={() => setEdit(null)} PaperProps={dlgPaper}>
        <Box sx={{ p: 1.5, maxHeight: '76vh', overflowY: 'auto' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1 }}><Row label="Room No"><input disabled value={edit?.room_number || '-'} style={{ ...fRo, color: '#FFD700' }} /></Row></Box>
            <Box sx={{ flex: 2 }}><Row label="Guest Name"><input disabled value={edit?.check_in_guest_name || edit?.guest_name || '-'} style={fRo} /></Row></Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}><Row label="Booking ID"><input disabled value={edit?.booking_id || '-'} style={{ ...fRo, color: '#FFD700', fontSize: '13px' }} /></Row></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}><Row label="Company Name"><input disabled value={edit?.company_name || '-'} style={{ ...fRo, fontSize: '13px' }} /></Row></Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1 }}><Row label="Old Receipt Amount"><input disabled value={edit?.old_amount || ''} style={{ ...fRo, color: '#FFD700' }} /></Row></Box>
            <Box sx={{ flex: 1 }}><Row label="Old Receipt Mode"><input disabled value={edit?.old_pay_mode || ''} style={fRo} /></Row></Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Row label="New Receipt Amount">
                <input inputMode="decimal" value={edit?.new_receipt_amount || ''} disabled={!canEdit}
                  onChange={(e) => { let v = e.target.value.replace(/[^0-9.]/g, ''); const p = v.split('.'); if (p.length > 2) v = p[0] + '.' + p.slice(1).join(''); setEdit((x) => ({ ...x, new_receipt_amount: v })); }}
                  style={{ ...fInp, color: '#FFD700' }} />
              </Row>
            </Box>
            <Box sx={{ flex: 1 }}>
              <Row label="Trans. Mode">
                <select value={edit?.trans_mode || ''} disabled={!canEdit} onChange={(e) => setEdit((x) => ({ ...x, trans_mode: e.target.value }))} style={fInp}>
                  <option value="">-- Select --</option>
                  {modeOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Row>
            </Box>
          </Box>
          <Row label="Payment Type">
            <select value={edit?.adv_type || ''} disabled={!canEdit} onChange={(e) => setEdit((x) => ({ ...x, adv_type: e.target.value }))} style={fInp}>
              <option value="">-- Select --</option>
              {typeOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Row>
          <Row label="Tariff By">
            <select value={edit?.tariff_by || ''} disabled={!canEdit} onChange={(e) => setEdit((x) => ({ ...x, tariff_by: e.target.value }))} style={fInp}>
              <option value="">-- Select --</option>
              {userOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Row>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Row label="Receipt Date">
                <input className="mdt-date" type="date" value={edit?.date || ''} disabled={!canEdit}
                  onChange={(e) => { const v = e.target.value; if (v) setEdit((x) => ({ ...x, date: v })); }}
                  style={{ ...fInp, padding: '0 4px', fontSize: '14px', fontFamily: 'inherit' }} />
              </Row>
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Row label="Time">
                {(() => {
                  const tp = timeParts(edit?.time);
                  const sel = { ...fInp, padding: '0 2px', fontSize: '14px', textAlign: 'center', flex: 1, minWidth: 0 };
                  return (
                    <Box sx={{ display: 'flex', gap: '3px' }}>
                      <select value={tp.h} disabled={!canEdit} onChange={(e) => setTimePart('h', e.target.value)} style={sel}>
                        {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((h) => <option key={h} value={h}>{h}</option>)}
                      </select>
                      <select value={tp.m} disabled={!canEdit} onChange={(e) => setTimePart('m', e.target.value)} style={sel}>
                        {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                      <select value={tp.ap} disabled={!canEdit} onChange={(e) => setTimePart('ap', e.target.value)} style={sel}>
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </Box>
                  );
                })()}
              </Row>
            </Box>
          </Box>
          <Row label="Account Name">
            <select value={edit?.account_name || ''} disabled={!canEdit} onChange={(e) => setEdit((x) => ({ ...x, account_name: e.target.value }))} style={fInp}>
              <option value="">-- Select --</option>
              {accountOptions(edit?.account_name).map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Row>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, px: 1.5, pb: 1 }}>
          {/* WhatsApp is in the receipt preview (PRINT); UPDATE takes its place here */}
          <Button sx={colorBtn('#df27ff')} onClick={() => openPreview()}>Print</Button>
          {canEdit && !blockUpdate && <Button sx={colorBtn('#00be0d')} disabled={busy} onClick={saveEdit}>Update</Button>}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, p: 1.5, pt: 0.5 }}>
          {canEdit && <Button sx={colorBtn('#0eceff')} disabled={busy} onClick={deleteEdit}>Delete</Button>}
          <Button sx={colorBtn('#ff0000')} onClick={() => setEdit(null)}>Close</Button>
        </Box>
      </Dialog>

      {/* receipt preview (PRINT) + DOWNLOAD PDF */}
      <Dialog open={!!preview} onClose={() => setPreview(null)}
        // solid black behind the receipt: the edit form's buttons must not show through
        sx={{ '& .MuiBackdrop-root': { backgroundColor: '#000 !important' } }}
        PaperProps={{ className: dlgPaper.className, sx: { ...dlgPaper.sx, maxWidth: '96vw', width: '96vw' } }}>
        {dlgHead("Receipt")}
        <Box sx={{ bgcolor: '#f0f2f5' }}>
          {preview && (
            // no scrollbar: the frame takes the height of the scaled receipt
            <iframe title="Receipt" srcDoc={preview.html} scrolling="no"
              onLoad={(e) => {
                const f = e.currentTarget;
                const size = () => {
                  try {
                    const h = parseInt(f.contentDocument.body.getAttribute('data-fit-height'), 10);
                    if (h > 0) f.style.height = `${h}px`;
                  } catch (_) { /* ignore */ }
                };
                size();
                setTimeout(size, 150);
              }}
              style={{ width: '100%', height: '60vh', border: 0, display: 'block', background: '#f0f2f5', overflow: 'hidden' }} />
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, p: 1.5 }}>
          <Button sx={colorBtn('#ff0000')} onClick={() => setPreview(null)}>Close</Button>
          <Button sx={colorBtn('#df27ff')} disabled={pdfBusy} onClick={doPdf}>{pdfBusy ? 'Wait...' : 'Download PDF'}</Button>
          <Button sx={colorBtn('#00be0d')} disabled={waBusy} onClick={doWhatsApp}>{waBusy ? 'Wait...' : 'WhatsApp'}</Button>
        </Box>
      </Dialog>

      {/* beverages row: pay mode / UPI account only */}
      <Dialog open={!!bev} onClose={() => setBev(null)} PaperProps={dlgPaper}>
        {dlgHead("Beverages Payment Edit")}
        <Box sx={{ p: 1.5 }}>
          <Row label="Item"><input disabled value={bev?.payment_type || ''} style={{ ...fRo, color: '#FFD700' }} /></Row>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ flex: 1 }}><Row label="Room No"><input disabled value={bev?.room_number || '-'} style={fRo} /></Row></Box>
            <Box sx={{ flex: 1 }}><Row label="Amount"><input disabled value={bev?.old_amount || ''} style={{ ...fRo, color: '#FFD700' }} /></Row></Box>
          </Box>
          <Row label="Pay Mode">
            <select value={bev?.pay_mode || ''} disabled={!canEdit}
              onChange={(e) => { const v = e.target.value; setBev((x) => ({ ...x, pay_mode: v, account_name: v === 'UPI' ? (x.account_name || '') : '' })); }} style={fInp}>
              {['CASH', 'UPI', 'CARD'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Row>
          {bev?.pay_mode === 'UPI' && (
            <Row label="Account Name">
              <select value={bev?.account_name || ''} disabled={!canEdit} onChange={(e) => setBev((x) => ({ ...x, account_name: e.target.value }))} style={fInp}>
                <option value="">-- Select --</option>
                {accountOptions(bev?.account_name).map((a) => <option key={a} value={a}>{a} UPI</option>)}
              </select>
            </Row>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, p: 1.5, pt: 0 }}>
          <Button sx={colorBtn('#ff0000')} onClick={() => setBev(null)}>Close</Button>
          {canEdit && <Button sx={colorBtn('#00be0d')} disabled={busy} onClick={saveBev}>Update</Button>}
        </Box>
      </Dialog>
    </Box>
  );
}
