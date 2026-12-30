import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Typography, CircularProgress, Dialog, TextField, Select, MenuItem, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";
import AddAPhotoIcon from "@mui/icons-material/AddAPhoto";
import CloseIcon from "@mui/icons-material/Close";
import ImageIcon from "@mui/icons-material/Image";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { BASE_URL } from "../../API/Constants";
import { RANGES } from "../../components/DateRangeButtons";
import { card, darkField, labelStyle, row, cell } from "./MobileCheckinUpdate";
import { colorBtn } from "./mobileButton";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Mobile App -> EXPENSES: phone version of the web Expenses Details page (same API).
// Form on top (look of the mobile Check-In Update page), saved expenses below as cards; tap a card to edit it.

const listOf = (res) => res?.data?.data || res?.data || [];
const today = () => dayjs().format("YYYY-MM-DD");
const same = (a, b) => String(a ?? "") === String(b ?? "");
const modesOf = (acc) => (acc?.pay_mode ? acc.pay_mode.split(",").map((m) => m.trim()).filter(Boolean) : []);
const money = (v) => (parseFloat(v || 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const imageUrl = (path) => (path ? `${BASE_URL}storage/${path}` : "");
const isPdf = (name) => /\.pdf$/i.test(name || "");
const emptyForm = () => ({
  id: null, expense_hotel_id: "", expense_head_id: "", expense_sub_head_id: "", expense_date: today(),
  expense_account_id: "", pay_mode: "", room_no: "", amount: "", remarks: "",
});
const FIELDS = ["expense_hotel_id", "expense_head_id", "expense_sub_head_id", "expense_date", "expense_account_id", "pay_mode", "room_no", "amount", "remarks"];

// Check-In Update fields, for the cases that page does not have
const inputKey = '& .MuiInputBase-input';
const selectField = { ...darkField, '& .MuiSelect-icon.Mui-disabled': { color: '#8faac8' } }; // arrow also shows while locked
const dateField = { ...darkField, [inputKey]: { ...darkField[inputKey], fontSize: '13px', padding: '4px 8px', colorScheme: 'dark' } };
const amountField = { ...darkField, [inputKey]: { ...darkField[inputKey], fontSize: '16px', color: '#ffd166 !important', WebkitTextFillColor: '#ffd166 !important' } };
const remarksField = {
  ...darkField, height: '62px',
  '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '59px', padding: '8px 0', alignItems: 'flex-start' },
};
const headBar = {
  background: 'linear-gradient(180deg, #33a3a3 0%, #237a7a 100%)', py: 0.9, px: 2,
  borderBottom: '1px solid #1d5680', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
};
const small = { fontSize: '12px', color: '#c5d6e8', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const line = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 };

const Field = ({ label, note, children }) => (
  <>
    <Box sx={{ ...line, alignItems: 'baseline', gap: 0.5 }}>
      <Typography noWrap sx={{ ...labelStyle, flexShrink: 0 }}>{label}</Typography>
      {note}
    </Box>
    {children}
  </>
);

const Note = ({ text, value, color }) => (
  <Typography sx={{ fontSize: '10.5px', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: value < 0 ? '#ff6b6b' : color }}>
    {text} {money(value)}
  </Typography>
);

export default function MobileExpenses() {
  const navigate = useNavigate();
  const topRef = useRef(null);
  const fileRef = useRef(null);
  const role = (localStorage.getItem("role") || "").toLowerCase();
  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperAdmin = role === "superadmin"; // admin / user: only TODAY and YESTERDAY

  const [masters, setMasters] = useState({ hotels: [], accounts: [], heads: [], subs: [] });
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [oldImage, setOldImage] = useState("");
  const [saving, setSaving] = useState(false);
  const [bigImage, setBigImage] = useState("");
  const [available, setAvailable] = useState(null);
  const [balanceTick, setBalanceTick] = useState(0);

  const [range, setRange] = useState({ from: today(), to: today() });
  const [list, setList] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const loadNo = useRef(0);

  useEffect(() => {
    Promise.all(["hotels", "accounts", "heads", "sub-heads"].map((n) => api.get(`api/expense-${n}`, null, true)))
      .then(([h, a, hd, s]) => setMasters({ hotels: listOf(h), accounts: listOf(a), heads: listOf(hd), subs: listOf(s) }))
      .catch(() => toast.error("Failed to load expense masters"));
  }, []);

  const loadRows = useCallback(async () => {
    const no = ++loadNo.current; // only the latest dates are shown
    setLoading(true);
    try {
      const res = await api.get(`api/expenses?from=${range.from}&to=${range.to}`, null, true);
      if (no === loadNo.current) setList({ rows: res?.data?.data || [], total: res?.data?.total || 0 });
    } catch (e) {
      if (no === loadNo.current) { setList({ rows: [], total: 0 }); toast.error("Failed to load expenses"); }
    } finally {
      if (no === loadNo.current) setLoading(false);
    }
  }, [range]);
  useEffect(() => { loadRows(); }, [loadRows]);

  // money in the chosen account / mode (this hotel only; null = not shown)
  useEffect(() => {
    setAvailable(null);
    if (!form.expense_hotel_id || !form.expense_account_id || !form.pay_mode || !form.expense_date) return undefined;
    let live = true;
    const q = new URLSearchParams({ hotel_id: form.expense_hotel_id, date: form.expense_date, account_id: form.expense_account_id, pay_mode: form.pay_mode });
    if (form.id) q.append("exclude_id", form.id);
    api.get(`api/expenses/balance?${q.toString()}`, null, true)
      .then((res) => { if (live) setAvailable(res?.data?.available ?? null); })
      .catch(() => {});
    return () => { live = false; };
  }, [form.expense_hotel_id, form.expense_account_id, form.pay_mode, form.expense_date, form.id, balanceTick]);

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Hotel -> Head -> Sub-Head; Account -> Mode
  const heads = masters.heads.filter((h) => same(h.expense_hotel_id, form.expense_hotel_id));
  const subs = masters.subs.filter((s) => same(s.expense_head_id, form.expense_head_id));
  const modes = modesOf(masters.accounts.find((a) => same(a.id, form.expense_account_id)));

  const change = (key, value) => setForm((f) => {
    const n = { ...f, [key]: value };
    if (key === "expense_hotel_id") Object.assign(n, { expense_head_id: "", expense_sub_head_id: "" });
    if (key === "expense_head_id") n.expense_sub_head_id = "";
    if (key === "expense_account_id") {
      const m = modesOf(masters.accounts.find((a) => same(a.id, value)));
      n.pay_mode = m.includes(f.pay_mode) ? f.pay_mode : (m.length === 1 ? m[0] : "");
    }
    if (key === "amount") n.amount = value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    if (key === "remarks") n[key] = value.toUpperCase();
    return n;
  });

  const clearFile = () => { setFile(null); if (fileRef.current) fileRef.current.value = ""; };
  const resetForm = () => { setForm(emptyForm()); setOldImage(""); clearFile(); };

  const openRow = (r) => {
    setForm({
      ...Object.fromEntries(FIELDS.map((k) => [k, r[k] ?? ""])),
      id: r.id,
      voucher_no: r.voucher_no,
      expense_date: r.expense_date ? String(r.expense_date).slice(0, 10) : today(),
      amount: r.amount != null ? String(parseFloat(r.amount)) : "",
    });
    setOldImage(r.image || "");
    clearFile();
    topRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSave = async () => {
    const missing = [
      [!form.expense_hotel_id, "Select Hotel Name"],
      [!form.expense_date, "Select Date"],
      [!form.expense_head_id, "Select Head Name"],
      [!form.expense_account_id, "Select Account Name"],
      [subs.length > 0 && !form.expense_sub_head_id, "Select Sub-Head"],
      [!form.pay_mode, "Select Mode"],
      [!(parseFloat(form.amount) > 0), "Enter Amount"],
    ].find(([bad]) => bad);
    if (missing) { toast.error(missing[1]); return; }

    const fd = new FormData();
    FIELDS.forEach((k) => fd.append(k, form[k] ?? ""));
    if (file) fd.append("image", file);
    setSaving(true);
    try {
      const res = await api.post(form.id ? `api/expenses/${form.id}/update` : "api/expenses", fd);
      toast.success(form.id ? "Expense updated" : `Voucher ${res?.data?.voucher_no || ""} created`);
      resetForm();
      loadRows();
      setBalanceTick((n) => n + 1);
    } catch (e) {
      console.error(e); // the API class shows the message
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!form.id || !await appConfirm("Delete this expense?")) return;
    setSaving(true);
    try {
      await api.delete(`api/expenses/${form.id}`);
      toast.success("Expense deleted");
      resetForm();
      loadRows();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const select = (key, label, options, { disabled, empty = "No data", note } = {}) => (
    <Field label={label} note={note}>
      <Select fullWidth size="small" value={options.some(([v]) => same(v, form[key])) ? form[key] : ""}
        disabled={disabled} onChange={(e) => change(key, e.target.value)} sx={selectField}>
        <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>{options.length === 0 ? empty : "-- SELECT --"}</em></MenuItem>
        {options.map(([v, t]) => <MenuItem key={v} value={v} sx={{ fontSize: '13px' }}>{t}</MenuItem>)}
      </Select>
    </Field>
  );
  const input = (key, label, sx, { note, ...props } = {}) => (
    <Field label={label} note={note}>
      <TextField fullWidth size="small" autoComplete="off" value={form[key] ?? ""} onChange={(e) => change(key, e.target.value)} sx={sx} {...props} />
    </Field>
  );
  const showBill = (src, pdf) => { if (pdf) window.open(src, "_blank", "noopener"); else setBigImage(src); };

  const shownImage = preview || imageUrl(oldImage);
  const shownIsPdf = file ? isPdf(file.name) : isPdf(oldImage);
  const balance = available == null ? null : available - (parseFloat(form.amount) || 0);

  const buttons = form.id ? [
    ...(isAdmin ? [["Delete", handleDelete, '#a0522d']] : []),
    ["Close", resetForm, '#ff0000'],
    ["Update", handleSave, '#0ea5e9'],
  ] : [
    ["Close", () => navigate("/mobile-app"), '#ff0000'],
    ["Pay", handleSave, '#00be0d'],
  ];

  return (
    <Box ref={topRef} sx={{ width: '100%', minHeight: '100%', bgcolor: '#06151d', color: '#e0e6f0', p: '6px', boxSizing: 'border-box' }}>
      {/* form */}
      <Box sx={{ ...card, mb: 1.25 }}>
        <Box sx={headBar}>
          <Typography sx={{ fontSize: '18px', color: '#ffffff', fontWeight: '500' }}>
            {form.id ? `Edit Expense ${form.voucher_no || ""}` : "Expenses"}
          </Typography>
        </Box>

        <Box sx={{ px: 2, py: 2 }}>
          <Box sx={row}>
            <Box sx={cell()}>{select("expense_hotel_id", "Hotel Name", masters.hotels.map((h) => [h.id, h.hotel_name]))}</Box>
            <Box sx={cell()}>{input("expense_date", "Date", dateField, { type: "date" })}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{select("expense_head_id", "Head Name", heads.map((h) => [h.id, h.head_name]), { disabled: !form.expense_hotel_id, empty: "NO HEAD" })}</Box>
            <Box sx={cell()}>{select("expense_account_id", "Account Name", masters.accounts.map((a) => [a.id, a.account_name]))}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{select("expense_sub_head_id", "Sub-Head", subs.map((s) => [s.id, s.sub_head_name]), { disabled: !form.expense_head_id, empty: "NO SUB-HEAD" })}</Box>
            <Box sx={cell()}>
              {select("pay_mode", "Mode", modes.map((m) => [m, m]), {
                disabled: !form.expense_account_id, empty: "NO MODE",
                note: available != null && <Note text="TOTAL" value={available} color="#ffa726" />,
              })}
            </Box>
          </Box>
          <Box sx={{ mb: 1.5 }}>
            {input("amount", "Amount", amountField, {
              inputProps: { inputMode: "decimal" },
              note: balance != null && <Note text="BALANCE" value={balance} color="#ffd166" />,
            })}
          </Box>
          <Box sx={{ mb: 1.5 }}>{input("remarks", "Remarks", remarksField, { multiline: true, rows: 2 })}</Box>

          {/* bill image */}
          <Typography sx={labelStyle}>Bill Image</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="button" type="button" onClick={() => fileRef.current?.click()} sx={{
              ...darkField, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, cursor: 'pointer',
              color: '#8faac8', fontSize: '13px', fontWeight: 'bold', fontFamily: 'inherit',
            }}>
              <AddAPhotoIcon sx={{ fontSize: 18 }} /> {shownImage ? "Change Image" : "Add Image"}
            </Box>
            {shownImage && (shownIsPdf ? (
              <Box onClick={() => showBill(shownImage, true)} sx={{ ...darkField, width: 48, flexShrink: 0, color: '#ff6b6b', fontSize: 12, fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>PDF</Box>
            ) : (
              <Box component="img" src={shownImage} alt="bill" onClick={() => showBill(shownImage, false)}
                sx={{ ...darkField, width: 48, flexShrink: 0, objectFit: 'cover' }} />
            ))}
            {file && <CloseIcon aria-label="Remove image" onClick={clearFile} sx={{ color: '#ff6b6b', fontSize: 24 }} />}
          </Box>
          <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />

          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            {buttons.map(([text, onClick, color]) => (
              <Button key={text} onClick={onClick} disabled={saving} sx={colorBtn(color)}>{text}</Button>
            ))}
          </Box>
        </Box>
      </Box>

      {/* dates + total of the list */}
      <Box sx={{ ...card, mb: 1.25 }}>
        <Box sx={{ ...headBar, ...line }}>
          <Typography sx={{ fontSize: '14px', fontWeight: '500', color: '#ffffff' }}>Total Expenses ({list.rows.length})</Typography>
          <Typography sx={{ fontSize: '17px', fontWeight: 'bold', color: '#ffe08a', fontVariantNumeric: 'tabular-nums' }}>₹{money(list.total)}</Typography>
        </Box>
        <Box sx={{ px: 2, py: 1.5 }}>
          {isSuperAdmin && <Box sx={row}>
            {[["From", "from"], ["To", "to"]].map(([label, key]) => (
              <Box key={key} sx={cell()}>
                <Field label={label}>
                  <TextField fullWidth size="small" type="date" value={range[key]} sx={dateField}
                    onChange={(e) => { const v = e.target.value; if (v) setRange((p) => ({ ...p, [key]: v })); }} />
                </Field>
              </Box>
            ))}
          </Box>}
          <Box sx={{ display: 'flex', gap: 1 }}>
            {RANGES.filter((r) => isSuperAdmin || r.label !== "THIS MONTH").map((r) => {
              const [from, to] = r.get();
              const on = from === range.from && to === range.to;
              return (
                <Button key={r.label} onClick={() => setRange({ from, to })}
                  sx={{ ...colorBtn(on ? '#ffb300' : '#1d5680', '34px'), fontSize: '11px', px: 0.5, color: on ? '#ffd166' : '#ffffff' }}>{r.label}</Button>
              );
            })}
          </Box>
        </Box>
      </Box>

      {/* one card per expense */}
      {loading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={24} sx={{ color: '#7cc3ff' }} /></Box>
      ) : list.rows.length === 0 ? (
        <Typography sx={{ textAlign: 'center', py: 4, color: '#8faac8', fontSize: '13px' }}>No expenses in the selected dates.</Typography>
      ) : list.rows.map((r) => (
        <Box key={r.id} onClick={() => openRow(r)} sx={{
          ...card, mb: 1, px: 1.25, py: 1, cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
          borderLeft: '4px solid #ffa726', ...(form.id === r.id && { background: '#123f5e' }), '&:active': { filter: 'brightness(1.25)' },
        }}>
          {/* same order as the web list, every line from the left: date, hotel / head, sub head / remarks / amount, mode, image / user, voucher */}
          <Typography sx={{ ...small, color: '#7cc3ff' }}>
            {[r.expense_date && dayjs(r.expense_date).format("DD-MM-YYYY"), r.hotel_name].filter(Boolean).join(" · ")}
          </Typography>
          <Typography sx={{ ...small, fontSize: '14px', fontWeight: 'bold', color: '#ffffff', mt: '3px' }}>
            {[r.head_name, r.sub_head_name].filter(Boolean).join(" · ") || "-"}
          </Typography>
          {(r.remarks || r.room_no) && (
            <Typography sx={{ fontSize: '12px', color: '#c5d6e8', mt: '3px', overflowWrap: 'anywhere' }}>
              {[r.room_no && `ROOM ${r.room_no}`, r.remarks].filter(Boolean).join(" - ")}
            </Typography>
          )}
          <Box sx={{ ...line, justifyContent: 'flex-start', mt: '4px' }}>
            <Typography sx={{ fontSize: '15px', fontWeight: 'bold', color: '#ffd166', whiteSpace: 'nowrap' }}>₹{money(r.amount)}</Typography>
            <Typography sx={small}>{[r.pay_mode, r.account_name].filter(Boolean).join(" · ")}</Typography>
            {r.image && (
              <Box onClick={(e) => { e.stopPropagation(); showBill(imageUrl(r.image), isPdf(r.image)); }} sx={{
                display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, px: 1.2, py: '3px', borderRadius: 0,
                border: '1px solid #4a9fd8', color: '#7cc3ff', fontSize: '11px', fontWeight: 'bold',
              }}>
                <ImageIcon sx={{ fontSize: 14 }} /> VIEW
              </Box>
            )}
          </Box>
          <Typography sx={{ ...small, fontSize: '11px', color: '#8faac8', mt: '4px' }}>
            {r.user_name}{r.user_name && r.voucher_no ? " · " : ""}<Box component="span" sx={{ color: '#ffd166', fontWeight: 'bold' }}>{r.voucher_no}</Box>
          </Typography>
        </Box>
      ))}

      {/* big view of a bill image */}
      <Dialog open={!!bigImage} onClose={() => setBigImage("")} PaperProps={{ sx: { bgcolor: '#081a23', border: '1.5px solid #1d5680', borderRadius: '3px', m: 1.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 0.5 }}>
          <CloseIcon aria-label="Close" onClick={() => setBigImage("")} sx={{ color: '#ffffff', fontSize: 28, cursor: 'pointer' }} />
        </Box>
        <Box component="img" src={bigImage || undefined} alt="bill" sx={{ display: 'block', maxWidth: '100%', maxHeight: '78vh', objectFit: 'contain' }} />
      </Dialog>
    </Box>
  );
}
