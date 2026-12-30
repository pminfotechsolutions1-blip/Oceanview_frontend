import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";

const api = new API();

// Mobile "Invoice" page (Mobile App menu, phones only).
// Date + Invoice No search. The list = the web Total Summary report (api/reports/guest-summary)
// for the chosen date, or every date matching the typed invoice number; tap a row to select it,
// tap it again to open the same Invoice Modification (edit) page as the web report's double-click.

const num = (v) => (parseFloat(v || 0) || 0).toFixed(2);
const dmy = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");

const COLS = [
  ["Invoice No", (r) => r.invoice_no],
  ["Guest Name", (r) => r.guest_name, "left"],
  ["Room No", (r) => (r.no_show ? "NO SHOW" : r.room_no)],
  ["Company Name", (r) => r.company_name, "left"],
  ["Booking ID", (r) => r.booking_id, "left"],
  ["Phone No", (r) => r.phone_no],
  ["Check In Dt", (r) => dmy(r.check_in_date)],
  ["Check In Time", (r) => r.check_in_time],
  ["Check Out Dt", (r) => dmy(r.check_out_date)],
  ["Check Out Time", (r) => r.check_out_time],
  ["Persons", (r) => r.persons],
  ["Booking Type", (r) => r.room_type, "left"],
  ["Room Type", (r) => r.booking_type, "left"],
  ["Food Plan", (r) => r.food_plan],
  ["Charges", (r) => num(r.charges), "right"],
  ["Nights", (r) => r.nights],
  ["Total Charges", (r) => num(r.total_charges), "right"],
  ["Total Tax", (r) => num(r.total_tax), "right"],
  ["Total Invoice", (r) => num(r.total_invoice), "right"],
  ["Total Adv", (r) => num(r.total_adv), "right"],
  ["Ch-Out Pay", (r) => num(r.checkout_pay || r.ch_out_pay), "right"],
  ["Cash", (r) => num(r.cash), "right"],
  ["Upi", (r) => num(r.upi), "right"],
  ["Card", (r) => num(r.card), "right"],
  ["Credit", (r) => num(r.credit), "right"],
  ["Refund", (r) => num(r.refund), "right"],
  ["Remark", (r) => r.remark, "left"],
];

export default function MobileInvoice() {
  const navigate = useNavigate();
  // coming back from the edit page: same date / type / search as before
  const saved = (() => {
    try { return JSON.parse(sessionStorage.getItem("mobileInvoice") || "{}"); } catch (e) { return {}; }
  })();
  const [date, setDate] = useState(saved.date || dayjs().format("YYYY-MM-DD"));
  const [search, setSearch] = useState(saved.search || "");
  const [query, setQuery] = useState((saved.search || "").trim());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  // search box: wait until typing stops
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 500);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoading(true);
    setSelected(null);
    // search typed: all dates; otherwise only the chosen date
    const url = query
      ? `api/reports/guest-summary?invoice_only=1&search=${encodeURIComponent(query)}`
      : `api/reports/guest-summary?from_date=${date}&to_date=${date}`;
    api.get(url)
      .then((res) => {
        if (!alive) return;
        const list = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
        setRows(Array.isArray(list) ? list : []);
      })
      .catch(() => { if (alive) setRows([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [date, query]);

  // fromMobileInvoice: the edit page's Close comes back here (not the dashboard)
  const openEdit = (r) => {
    try { sessionStorage.setItem("mobileInvoice", JSON.stringify({ date, search })); } catch (e) { /* ignore */ }
    navigate(`/invoice-modification/${r.check_in_id || r.id}`, { state: { reportData: r, fromMobileInvoice: true } });
  };
  const tapRow = (idx, r) => {
    if (selected === idx) openEdit(r);
    else setSelected(idx);
  };

  // ---------- styles ----------
  const field = {
    height: '38px', border: '1.5px solid #4a9fd8', borderRadius: '6px', padding: '0 8px',
    background: '#0b2230', color: '#ffffff', fontSize: '16px', fontWeight: 'bold', colorScheme: 'dark',
    boxSizing: 'border-box', minWidth: 0,
  };
  const th = { px: '8px', py: '7px', fontSize: '12px', fontWeight: 'bold', color: '#7cc3ff', whiteSpace: 'nowrap', borderBottom: '1px solid #1d5680', bgcolor: '#0a1c2a', position: 'sticky', top: 0, zIndex: 1 };
  const td = { px: '8px', py: '7px', fontSize: '12px', color: '#ffffff', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(124,195,255,0.15)' };

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1.5, boxSizing: 'border-box' }}>
      {/* date + invoice no search */}
      <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...field, flex: 1 }} />
        <input
          placeholder="INVOICE NO"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...field, flex: 1, width: '100%' }}
        />
      </Box>

      {(
        <Box sx={{ border: '1.5px solid #1d5680', borderRadius: '4px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)' }}>

          <Box sx={{ overflow: 'auto', maxHeight: 'calc(100vh - 210px)', WebkitOverflowScrolling: 'touch' }}>
            <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: '100%' }}>
              <thead>
                <tr>{COLS.map(([h]) => <Box component="th" key={h} sx={th}>{h}</Box>)}</tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 4 }}><CircularProgress size={22} sx={{ color: '#7cc3ff' }} /></Box></tr>
                ) : rows.length === 0 ? (
                  <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 3, color: '#8faac8' }}>No data available</Box></tr>
                ) : rows.map((r, idx) => (
                  <Box component="tr" key={idx} onClick={() => tapRow(idx, r)}
                    sx={{ cursor: 'pointer', '& td': selected === idx ? { bgcolor: '#FF4D4D', fontWeight: 'bold' } : {} }}>
                    {COLS.map(([h, get, align]) => (
                      <Box component="td" key={h} sx={{ ...td, textAlign: align || 'center' }}>{get(r) ?? ''}</Box>
                    ))}
                  </Box>
                ))}
              </tbody>
            </Box>
          </Box>
          {rows.length > 0 && (
            <Typography sx={{ color: '#8faac8', fontSize: '11px', textAlign: 'center', py: '5px', borderTop: '1px solid #1d5680' }}>
              Tap a row to select, tap again to edit
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
