import React, { useEffect, useMemo, useState } from "react";
import { Box, Typography, CircularProgress, Dialog } from "@mui/material";
import { useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import dayjs from "dayjs";
import API from "../../API/API";
import { BASE_URL } from "../../API/Constants";
import { RANGES } from "../../components/DateRangeButtons";
import { colorBtn } from "./mobileButton";

const api = new API();

// Mobile "Expenses Report" (Mobile App menu; the web report's address also opens it on a phone).
// Same data and filters as the web report, in the look of the other mobile reports (MobileUserDateWiseReport).

const listOf = (res) => res?.data?.data || res?.data || [];
const num = (v) => parseFloat(v || 0) || 0;
const money = (v) => num(v).toFixed(2);
const commas = (v) => num(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const same = (a, b) => String(a ?? "") === String(b ?? "");
const modesOf = (acc) => (acc?.pay_mode || "").split(",").map((m) => m.trim()).filter(Boolean);
const imageUrl = (path) => (path ? `${BASE_URL}storage/${path}` : "");
const isPdf = (name) => /\.pdf$/i.test(name || "");
const show = (d, f) => (d && dayjs(d).isValid() ? dayjs(d).format(f) : "-");

// same order as the web report; room number first in the remarks
const COLS = [
  ["S.No", (r, i) => i + 1],
  ["Exp Date", (r) => show(r.expense_date, "DD-MM-YYYY")],
  ["Hotel Name", (r) => r.hotel_name || "-", "left"],
  ["Account", (r) => r.account_name || "-", "left"],
  ["Mode", (r) => r.pay_mode || "-"],
  ["Head Name", (r) => r.head_name || "-", "left"],
  ["Sub Head", (r) => r.sub_head_name || "-", "left"],
  ["Amount", (r) => money(r.amount), "right"],
  ["Remarks", (r) => [r.room_no && `ROOM ${r.room_no}`, r.remarks].filter(Boolean).join(" - ") || "-", "left"],
  ["User", (r) => r.user_name || "-"],
  ["Entry Date / Time", (r) => show(r.created_at, "DD-MM-YY hh:mm A")],
  ["Image", (r) => (r.image ? "VIEW" : "-")],
  ["Vocher No", (r) => r.voucher_no || "-"],
];
const AMOUNT_COL = COLS.findIndex(([h]) => h === "Amount");
const ACCOUNT_COLORS = ["#7cc3ff", "#ff9f43", "#b388ff", "#6EFF8D"];

// ---------- styles (same as the other mobile reports) ----------
const field = {
  height: '32px', border: '1px solid #4a9fd8', borderRadius: '5px', padding: '0 6px',
  background: '#0b2230', color: '#ffffff', fontSize: '12px', fontWeight: 'bold', colorScheme: 'dark',
  boxSizing: 'border-box', minWidth: 0, width: '100%', fontFamily: 'inherit', outline: 'none', textOverflow: 'ellipsis',
};
const card = { border: '1.5px solid #1d5680', borderRadius: '6px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)' };
const th = { px: '7px', py: '6px', fontSize: '11px', fontWeight: 'bold', color: '#7cc3ff', whiteSpace: 'nowrap', borderBottom: '1px solid #1d5680', bgcolor: '#0a1c2a', position: 'sticky', top: 0, zIndex: 1 };
const td = { px: '7px', py: '6px', fontSize: '11px', color: '#ffffff', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(124,195,255,0.15)' };
const grid = (cols) => ({ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: '7px' });
const box = { textAlign: 'center', py: '3px', px: '2px', border: '1px solid #1d5680', borderRadius: '5px', bgcolor: '#0a1c2a', minWidth: 0 };
const boxAmount = { fontSize: '12px', fontWeight: 'bold', lineHeight: 1.35, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
const boxName = { fontSize: '9.5px', fontWeight: 'bold', color: '#8faac8', lineHeight: 1.3, letterSpacing: '0.5px' };
const smallBtn = (c, h = '32px') => ({ ...colorBtn(c, h), px: 0, fontSize: '11px', fontFamily: 'inherit', cursor: 'pointer' });

const Labelled = ({ label, children }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography sx={{ fontSize: '10.5px', color: '#8faac8', mb: '2px', lineHeight: 1.3 }}>{label}</Typography>
    {children}
  </Box>
);

export default function MobileExpensesReport() {
  const navigate = useNavigate();
  const today = dayjs().format("YYYY-MM-DD");
  const [masters, setMasters] = useState({ hotels: [], accounts: [], heads: [], subs: [], modes: [] });
  const [filter, setFilter] = useState({ from: today, to: today, hotel_id: "", head_id: "", sub_head_id: "", account_id: "", pay_mode: "" });
  const [data, setData] = useState({ rows: [], total: 0 });
  const [moneyLeft, setMoneyLeft] = useState({}); // { ACCOUNT: { MODE: total amount } } up to the To date
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [reload, setReload] = useState(0); // REFRESH
  const [bigImage, setBigImage] = useState("");

  useEffect(() => {
    Promise.all(["hotels", "accounts", "heads", "sub-heads", "pay-modes"].map((n) => api.get(`api/expense-${n}`, null, true)))
      .then(([h, a, hd, s, m]) => setMasters({ hotels: listOf(h), accounts: listOf(a), heads: listOf(hd), subs: listOf(s), modes: listOf(m) }))
      .catch((e) => console.error(e));
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setSelected(null);
    const q = new URLSearchParams();
    Object.entries(filter).forEach(([k, v]) => { if (v) q.append(k, v); });
    api.get(`api/expenses?${q.toString()}`, null, true)
      .then((res) => { if (alive) setData({ rows: res?.data?.data || [], total: res?.data?.total || 0 }); })
      .catch(() => { if (alive) setData({ rows: [], total: 0 }); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [filter, reload]);

  useEffect(() => {
    let alive = true;
    api.get(`api/expenses/balances?date=${filter.to}`, null, true)
      .then((res) => { if (alive) setMoneyLeft(res?.data?.accounts || {}); })
      .catch(() => { if (alive) setMoneyLeft({}); });
    return () => { alive = false; };
  }, [filter.to, reload]);

  // Hotel -> Head -> Sub Head; Account -> Mode
  const set = (patch) => setFilter((f) => ({ ...f, ...patch }));
  const heads = masters.heads.filter((h) => !filter.hotel_id || same(h.expense_hotel_id, filter.hotel_id));
  const subs = masters.subs.filter((s) => (filter.head_id ? same(s.expense_head_id, filter.head_id) : (!filter.hotel_id || same(s.expense_hotel_id, filter.hotel_id))));
  // same name in two places: show where it belongs
  const named = (items, key, parent) => items.map((x) => [x.id, items.filter((y) => y[key] === x[key]).length > 1 ? `${x[key]} (${x[parent]})` : x[key]]);
  const account = masters.accounts.find((a) => same(a.id, filter.account_id));
  const modes = account ? modesOf(account) : masters.modes.map((m) => m.mode_name);

  // each account with its own modes (Masters), plus any old account / mode found in the listed expenses
  const accountBoxes = useMemo(() => {
    const groups = new Map([...masters.accounts].sort((a, b) => a.id - b.id).map((a) => [a.account_name, new Map(modesOf(a).map((m) => [m, 0]))]));
    data.rows.forEach((r) => {
      const name = r.account_name || "-";
      const mode = r.pay_mode || "-";
      if (!groups.has(name)) groups.set(name, new Map());
      groups.get(name).set(mode, (groups.get(name).get(mode) || 0) + num(r.amount));
    });
    return [...groups].map(([name, m]) => [name, [...m]]);
  }, [masters.accounts, data.rows]);

  const select = (label, value, onChange, options) => (
    <Labelled label={label}>
      <select className="mer-sel" value={value} onChange={(e) => onChange(e.target.value)} style={field}>
        <option value="">ALL</option>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </Labelled>
  );
  const totalBox = (
    <Box sx={{ ...box, borderColor: '#ffd166', bgcolor: 'rgba(255,209,102,0.08)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <Typography sx={{ ...boxName, color: '#ffd166' }}>TOTAL ({data.rows.length})</Typography>
      <Typography sx={{ ...boxAmount, fontSize: '13px', color: '#ffd166' }}>{money(data.total)}</Typography>
    </Box>
  );
  // TOTAL takes the free place after the last account's boxes, or its own line when there is none
  const totalFits = accountBoxes.length > 0 && accountBoxes[accountBoxes.length - 1][1].length % 3 !== 0;
  const openImage = (e, r) => {
    e.stopPropagation();
    if (isPdf(r.image)) window.open(imageUrl(r.image), "_blank", "noopener");
    else setBigImage(imageUrl(r.image));
  };

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1, boxSizing: 'border-box' }}>
      <style>{`
        .mer-date::-webkit-calendar-picker-indicator {
          width: 17px; height: 17px; padding: 0; margin: 0; cursor: pointer; opacity: 1; filter: none;
          background: no-repeat center / 17px 17px url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%237cc3ff' d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 16h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'/></svg>");
        }
        .mer-sel option { background: #0b2230; color: #ffffff; }
      `}</style>

      <Typography sx={{ color: '#ffd166', fontSize: '14px', fontWeight: 'bold', letterSpacing: '1px', textAlign: 'center', mb: 0.8 }}>
        EXPENSES REPORT
      </Typography>

      <Box sx={{ ...card, p: 1, mb: 1 }}>
        {/* filters */}
        <Box sx={{ ...grid(2), alignItems: 'end' }}>
          {select("Hotel Name", filter.hotel_id, (v) => set({ hotel_id: v, head_id: "", sub_head_id: "" }), masters.hotels.map((h) => [h.id, h.hotel_name]))}
          {select("Account Name", filter.account_id, (v) => set({ account_id: v, pay_mode: "" }), masters.accounts.map((a) => [a.id, a.account_name]))}
          {select("Head Name", filter.head_id, (v) => set({ head_id: v, sub_head_id: "" }), named(heads, "head_name", "hotel_name"))}
          {select("Mode", filter.pay_mode, (v) => set({ pay_mode: v }), modes.map((m) => [m, m]))}
          {select("Sub Head Name", filter.sub_head_id, (v) => set({ sub_head_id: v }), named(subs, "sub_head_name", "head_name"))}
          <Box sx={{ display: 'flex', gap: '7px' }}>
            <Box component="button" type="button" onClick={() => setReload((n) => n + 1)} sx={smallBtn('#00be0d')}>REFRESH</Box>
            <Box component="button" type="button" onClick={() => navigate("/mobile-app")} sx={smallBtn('#ff0000')}>CLOSE</Box>
          </Box>
        </Box>

        {/* account boxes: total amount (orange), mode, expenses of this report */}
        {accountBoxes.map(([name, list], a) => (
          <Box key={name} sx={{ mt: '7px' }}>
            <Typography sx={{ fontSize: '11px', fontWeight: 'bold', color: ACCOUNT_COLORS[a % ACCOUNT_COLORS.length], mb: '2px', lineHeight: 1.3 }}>{name}</Typography>
            <Box sx={grid(3)}>
              {list.map(([mode, amount]) => {
                const left = moneyLeft[name]?.[mode];
                return (
                  <Box key={mode} sx={box}>
                    {left != null && <Typography sx={{ ...boxAmount, color: left < 0 ? '#ff5c5c' : '#ff9f43' }}>{commas(left)}</Typography>}
                    <Typography sx={boxName}>{mode}</Typography>
                    <Typography sx={{ ...boxAmount, color: '#ffffff' }}>{money(amount)}</Typography>
                  </Box>
                );
              })}
              {totalFits && a === accountBoxes.length - 1 && totalBox}
            </Box>
          </Box>
        ))}
        {!totalFits && <Box sx={{ mt: '7px' }}>{totalBox}</Box>}

        {/* dates: last, just above the table */}
        <Box sx={{ display: 'flex', gap: '7px', mt: '9px', pt: '9px', borderTop: '1px solid rgba(124,195,255,0.2)' }}>
          {RANGES.map((r) => {
            const [from, to] = r.get();
            const on = from === filter.from && to === filter.to;
            return (
              <Box key={r.label} component="button" type="button" onClick={() => set({ from, to })}
                sx={{ ...smallBtn(on ? '#ffb300' : '#1d5680', '30px'), color: on ? '#ffd166' : '#ffffff' }}>{r.label}</Box>
            );
          })}
        </Box>
        <Box sx={{ ...grid(2), mt: '6px' }}>
          {[["From Date", "from"], ["To Date", "to"]].map(([label, k]) => (
            <Labelled key={k} label={label}>
              <input className="mer-date" type="date" value={filter[k]} onChange={(e) => { if (e.target.value) set({ [k]: e.target.value }); }} style={field} />
            </Labelled>
          ))}
        </Box>
      </Box>
      {/* rows */}
      <Box sx={card}>
        <Box sx={{ overflow: 'auto', maxHeight: '60vh', minHeight: '120px', WebkitOverflowScrolling: 'touch' }}>
          <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: '100%' }}>
            <thead>
              <tr>{COLS.map(([h]) => <Box component="th" key={h} sx={th}>{h}</Box>)}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 4, pl: '40vw' }}><CircularProgress size={22} sx={{ color: '#7cc3ff' }} /></Box></tr>
              ) : data.rows.length === 0 ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 3, color: '#8faac8', pl: '30vw' }}>No expenses</Box></tr>
              ) : (
                <>
                  {data.rows.map((r, idx) => (
                    <Box component="tr" key={r.id} onClick={() => setSelected(idx)}
                      sx={{ cursor: 'pointer', '& td': selected === idx ? { bgcolor: '#1a73e8', fontWeight: 'bold' } : {} }}>
                      {COLS.map(([h, get, align]) => (
                        <Box component="td" key={h} onClick={h === 'Image' && r.image ? (e) => openImage(e, r) : undefined} sx={{
                          ...td, textAlign: align || 'center',
                          ...(h === 'Remarks' && { whiteSpace: 'normal', minWidth: 170, overflowWrap: 'anywhere' }),
                          ...(h === 'Image' && r.image && { color: '#7cc3ff', fontWeight: 'bold', textDecoration: 'underline' }),
                          ...((h === 'Amount' || h === 'Vocher No') && selected !== idx && { color: '#ffba00', fontWeight: 'bold' }),
                        }}>
                          {get(r, idx)}
                        </Box>
                      ))}
                    </Box>
                  ))}
                  <tr>
                    {COLS.map(([h], i) => (
                      <Box component="td" key={h} sx={{ ...td, color: '#ffba00', fontWeight: 'bold', textAlign: i === AMOUNT_COL ? 'right' : 'left', bgcolor: 'rgba(255,186,0,0.07)' }}>
                        {i === 0 ? 'TOTAL' : (i === AMOUNT_COL ? money(data.total) : '')}
                      </Box>
                    ))}
                  </tr>
                </>
              )}
            </tbody>
          </Box>
        </Box>
      </Box>

      {/* big view of a bill image */}
      <Dialog open={!!bigImage} onClose={() => setBigImage("")} PaperProps={{ sx: { bgcolor: '#081a23', border: '1.5px solid #1d5680', borderRadius: '6px', m: 1.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 0.5 }}>
          <CloseIcon aria-label="Close" onClick={() => setBigImage("")} sx={{ color: '#ffffff', fontSize: 28, cursor: 'pointer' }} />
        </Box>
        <Box component="img" src={bigImage || undefined} alt="bill" sx={{ display: 'block', maxWidth: '100%', maxHeight: '78vh', objectFit: 'contain' }} />
      </Dialog>
    </Box>
  );
}
