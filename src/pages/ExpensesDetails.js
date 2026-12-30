import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Typography, TextField, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Dialog, IconButton, Tooltip, Button,
} from "@mui/material";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import CloseIcon from "@mui/icons-material/Close";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../API/API";
import { BASE_URL } from "../API/Constants";
import DateRangeButtons from "../components/DateRangeButtons";
import { FIELD_BG, FIELD_BORDER, FIELD_SHADOW, FIELD_ICON, LABEL_COLOR, PANEL_BG, PANEL_BORDER, headBar, glassBtn } from "../components/common/formTheme";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();
const listOf = (res) => res?.data?.data || res?.data || [];
const today = () => dayjs().format("YYYY-MM-DD");
const EMPTY = {
  id: null, expense_hotel_id: "", expense_head_id: "", expense_sub_head_id: "", expense_date: today(),
  expense_account_id: "", pay_mode: "", room_no: "", amount: "", remarks: "",
};

const headerStyle = {
  bgcolor: "#0f2133", color: "#b5d3e3", fontSize: "12px", fontWeight: "normal", height: "32px", boxSizing: "border-box",
  border: "none", borderBottom: "1px solid #2a5566", textAlign: "center", whiteSpace: "nowrap", py: 0, px: "8px", width: "1%",
};
const cellStyle = {
  color: "#fff", fontSize: "12px", fontWeight: "normal", border: "none", borderBottom: "1px solid #1c3346",
  textAlign: "center", whiteSpace: "nowrap", py: 0.5, px: "8px",
};
const leftCell = { ...cellStyle, textAlign: "left", pl: "4px" };
const inputSx = {
  flex: 1, background: FIELD_BG, boxShadow: FIELD_SHADOW, border: FIELD_BORDER, height: "32px", boxSizing: "border-box",
  "& .MuiOutlinedInput-notchedOutline": { border: "none !important" },
  "& .MuiOutlinedInput-root": { height: "30px", borderRadius: 0, fontSize: "12px", fontWeight: "normal" },
  "& .MuiInputBase-input": { color: "#ffffff !important", WebkitTextFillColor: "#ffffff !important", padding: "2px 8px", colorScheme: "dark" },
  "& .MuiInputBase-input.Mui-disabled": { color: "#7f8ea8 !important", WebkitTextFillColor: "#7f8ea8 !important" },
  "& .MuiSvgIcon-root, & .MuiSelect-icon.Mui-disabled": { color: `${FIELD_ICON} !important` },
};
const menuProps = { MenuProps: { PaperProps: { sx: { bgcolor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: 0, "& .MuiMenuItem-root": { fontSize: "13px" }, "& .Mui-selected": { bgcolor: "#4B90FC !important" } } } } };
const imageUrl = (path) => (path ? `${BASE_URL}storage/${path}` : "");
const isPdf = (name) => /\.pdf$/i.test(name || "");

// list: room number first, then the remarks
const remarksOf = (r) => [r.room_no && `ROOM ${r.room_no}`, r.remarks].filter(Boolean).join(" - ");

export default function ExpensesDetails() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const role = (localStorage.getItem("role") || "").toLowerCase();
  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperAdmin = role === "superadmin";

  const [hotels, setHotels] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [heads, setHeads] = useState([]);
  const [subHeads, setSubHeads] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [oldImage, setOldImage] = useState("");
  const [saving, setSaving] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);

  const [fromDate, setFromDate] = useState(today());
  const [toDate, setToDate] = useState(today());
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [selectedRow, setSelectedRow] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("api/expense-hotels", null, true),
      api.get("api/expense-accounts", null, true),
      api.get("api/expense-heads", null, true),
      api.get("api/expense-sub-heads", null, true),
    ]).then(([h, a, hd, s]) => {
      setHotels(listOf(h));
      setAccounts(listOf(a));
      setHeads(listOf(hd));
      setSubHeads(listOf(s));
    }).catch((e) => console.error(e));
  }, []);

  // money left in the chosen account / mode on the chosen date (this hotel only; null = not shown)
  const [available, setAvailable] = useState(null);
  const [balanceTick, setBalanceTick] = useState(0);
  useEffect(() => {
    if (!form.expense_hotel_id || !form.expense_account_id || !form.pay_mode || !form.expense_date) { setAvailable(null); return undefined; }
    let live = true;
    const q = new URLSearchParams({ hotel_id: form.expense_hotel_id, date: form.expense_date, account_id: form.expense_account_id, pay_mode: form.pay_mode });
    if (form.id) q.append("exclude_id", form.id);
    api.get(`api/expenses/balance?${q.toString()}`, null, true)
      .then((res) => { if (live) setAvailable(res?.data?.available ?? null); })
      .catch(() => { if (live) setAvailable(null); });
    return () => { live = false; };
  }, [form.expense_hotel_id, form.expense_account_id, form.pay_mode, form.expense_date, form.id, balanceTick]);

  // money left in every account and mode (this month up to the form's date): shown above CASH / UPI / BANK in the cards
  const [moneyLeft, setMoneyLeft] = useState({});
  useEffect(() => {
    if (!form.expense_date) return undefined;
    let live = true;
    api.get(`api/expenses/balances?date=${form.expense_date}`, null, true)
      .then((res) => { if (live) setMoneyLeft(res?.data?.accounts || {}); })
      .catch(() => { if (live) setMoneyLeft({}); });
    return () => { live = false; };
  }, [form.expense_date, balanceTick]);

  const loadRows = useCallback(async () => {
    try {
      const res = await api.get(`api/expenses?from=${fromDate}&to=${toDate}`, null, true);
      setRows(res?.data?.data || []);
      setTotal(res?.data?.total || 0);
    } catch (e) {
      console.error(e);
    }
  }, [fromDate, toDate]);

  useEffect(() => { loadRows(); }, [loadRows]);

  // preview of a newly picked file
  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const same = (a, b) => String(a ?? "") === String(b ?? "");
  // Hotel -> Head -> Sub-Head; Account -> Mode (accounts are not linked to a hotel / head)
  const hotelHeads = useMemo(() => heads.filter((h) => same(h.expense_hotel_id, form.expense_hotel_id)), [heads, form.expense_hotel_id]);
  const headSubs = useMemo(() => subHeads.filter((s) => same(s.expense_head_id, form.expense_head_id)), [subHeads, form.expense_head_id]);
  const account = accounts.find((a) => same(a.id, form.expense_account_id));
  const modes = account?.pay_mode ? account.pay_mode.split(",").map((m) => m.trim()).filter(Boolean) : [];
  // same head name under two accounts: show the account too

  const modeFor = (acc, current) => {
    const list = acc?.pay_mode ? acc.pay_mode.split(",").map((m) => m.trim()).filter(Boolean) : [];
    if (list.includes(current)) return current;
    return list.length === 1 ? list[0] : "";
  };

  const change = (field, value) => setForm((f) => {
    const n = { ...f, [field]: value };
    if (field === "expense_hotel_id") {
      Object.assign(n, { expense_head_id: "", expense_sub_head_id: "" });
    }
    if (field === "expense_head_id") {
      n.expense_sub_head_id = "";
    }
    if (field === "expense_account_id") {
      n.pay_mode = modeFor(accounts.find((a) => same(a.id, value)), f.pay_mode);
    }
    if (field === "amount") n.amount = value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    if (field === "room_no" || field === "remarks") n[field] = value.toUpperCase();
    return n;
  });

  const resetForm = () => {
    setForm({ ...EMPTY, expense_date: today() });
    setFile(null);
    setOldImage("");
    setSelectedRow(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const openRow = (r) => {
    setSelectedRow(r.id);
    setForm({
      id: r.id,
      voucher_no: r.voucher_no,
      expense_hotel_id: r.expense_hotel_id || "",
      expense_head_id: r.expense_head_id || "",
      expense_sub_head_id: r.expense_sub_head_id || "",
      expense_date: r.expense_date ? String(r.expense_date).slice(0, 10) : today(),
      expense_account_id: r.expense_account_id || "",
      pay_mode: r.pay_mode || "",
      room_no: r.room_no || "",
      amount: r.amount != null ? String(parseFloat(r.amount)) : "",
      remarks: r.remarks || "",
    });
    setFile(null);
    setOldImage(r.image || "");
    if (fileRef.current) fileRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async () => {
    if (!form.expense_hotel_id) return toast.error("Select Hotel Name");
    if (!form.expense_head_id) return toast.error("Select Head Name");
    if (headSubs.length > 0 && !form.expense_sub_head_id) return toast.error("Select Sub-Head");
    if (!form.expense_date) return toast.error("Select Date");
    if (!form.expense_account_id) return toast.error("Select Account Name");
    if (!form.pay_mode) return toast.error("Select Mode");
    if (!(parseFloat(form.amount) > 0)) return toast.error("Enter Amount");

    const fd = new FormData();
    ["expense_hotel_id", "expense_head_id", "expense_sub_head_id", "expense_date", "expense_account_id", "pay_mode", "room_no", "amount", "remarks"]
      .forEach((k) => fd.append(k, form[k] ?? ""));
    if (file) fd.append("image", file);

    setSaving(true);
    try {
      if (form.id) {
        await api.post(`api/expenses/${form.id}/update`, fd);
        toast.success("Expense updated");
      } else {
        const res = await api.post("api/expenses", fd);
        toast.success(`Voucher ${res?.data?.voucher_no || ""} created`);
      }
      resetForm();
      loadRows();
      setBalanceTick((n) => n + 1);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const handleDelete = async () => {
    if (!form.id || !await appConfirm("Delete this expense?")) return;
    setSaving(true);
    try {
      await api.delete(`api/expenses/${form.id}`);
      toast.success("Expense deleted");
      resetForm();
      loadRows();
      setBalanceTick((n) => n + 1);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // label above the box, so 4 fields fit side by side
  // note: small amount shown at the right of the label (available / remaining money)
  const fieldBox = (label, node, note) => (
    <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "20px", mb: 0, gap: 1 }}>
        <Typography sx={{ color: LABEL_COLOR, fontSize: "11px", lineHeight: "20px", whiteSpace: "nowrap" }}>{label}</Typography>
        {note}
      </Box>
      {node}
    </Box>
  );
  const moneyNote = (text, value, color) => (
    <Typography sx={{ fontSize: "11px", fontWeight: "bold", whiteSpace: "nowrap", color: value < 0 ? "#ff6b6b" : color }}>
      {text} {Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
    </Typography>
  );
  const select = (label, field, options, opts = {}) => fieldBox(label,
    <TextField select size="small" value={form[field] ?? ""} onChange={(e) => change(field, e.target.value)}
      disabled={opts.disabled} SelectProps={menuProps} sx={inputSx}>
      {options.length === 0 && <MenuItem disabled value="">{opts.empty || "No data"}</MenuItem>}
      {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
    </TextField>, opts.note
  );
  const input = (label, field, extra = {}) => fieldBox(label,
    <TextField size="small" value={form[field] ?? ""} onChange={(e) => change(field, e.target.value)}
      type={extra.type} placeholder={extra.placeholder} multiline={!!extra.rows} rows={extra.rows}
      sx={extra.rows ? { ...inputSx, height: "auto", "& .MuiOutlinedInput-root": { ...inputSx["& .MuiOutlinedInput-root"], height: "auto", p: 0 } } : inputSx} />, extra.note
  );
  const remaining = available == null ? null : available - (parseFloat(form.amount) || 0);

  // boxes beside the buttons: expenses of the dates below, by account and mode (e.g. MARINA: CASH UPI BANK)
  const accountBoxes = (() => {
    const groups = new Map();
    const modesOf = (a) => (a.pay_mode || "").split(",").map((m) => m.trim()).filter(Boolean);
    [...accounts].sort((a, b) => modesOf(b).length - modesOf(a).length)
      .forEach((a) => groups.set(a.account_name, Object.fromEntries(modesOf(a).map((m) => [m, 0]))));
    rows.forEach((r) => {
      const name = r.account_name || "OTHER";
      const mode = r.pay_mode || "-";
      if (!groups.has(name)) groups.set(name, {});
      const g = groups.get(name);
      g[mode] = (g[mode] || 0) + (parseFloat(r.amount) || 0);
    });
    return [...groups].filter(([, modesTotal]) => Object.keys(modesTotal).length > 0);
  })();
  // one card: name + its expenses on top; each mode: money left (orange), mode, expenses
  const amountCard = (name, sum, cells, color) => (
    <Box key={name} sx={{ border: `1px solid ${color}66`, borderTop: `3px solid ${color}`, borderRadius: "6px", bgcolor: "#0b1120", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.35)" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.5, px: 1, height: 26, bgcolor: `${color}1f` }}>
        <Typography sx={{ color, fontSize: "11px", fontWeight: "bold", whiteSpace: "nowrap" }}>{name}</Typography>
        {sum != null && <Typography sx={{ color: "#FFD700", fontSize: "12px", fontWeight: "bold" }}>{Number(sum).toFixed(2)}</Typography>}
      </Box>
      <Box sx={{ display: "flex" }}>
        {cells.map(([label, value, left], i) => (
          <Box key={label} sx={{ flex: 1, minWidth: 58, px: 0.6, py: 0.5, textAlign: "center", borderLeft: i ? "1px solid #1c2b4d" : "none" }}>
            {left != null && (
              <Typography title="Balance" sx={{ color: left < 0 ? "#ff6b6b" : "#ff9f43", fontSize: "11px", fontWeight: "bold", lineHeight: 1.5, whiteSpace: "nowrap" }}>
                {Number(left).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
              </Typography>
            )}
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold", lineHeight: 1.4, whiteSpace: "nowrap" }}>{label}</Typography>
            <Typography sx={{ color: sum == null ? "#FFD700" : (value ? "#fff" : "#5f6f8c"), fontSize: "12px", fontWeight: "bold", lineHeight: 1.4 }}>{Number(value).toFixed(2)}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
  const shownImage = preview || imageUrl(oldImage);
  const shownIsPdf = file ? isPdf(file.name) : isPdf(oldImage);
  const clearFile = () => { setFile(null); if (fileRef.current) fileRef.current.value = ""; };

  const buttons = form.id ? [
    ...(isAdmin ? [{ label: "DELETE", onClick: handleDelete, bg: "#b23b3b", hover: "#6f370f" }] : []),
    { label: "CLOSE", onClick: resetForm, bg: "#FF0000", hover: "#cc0000" },
    { label: "UPDATE", onClick: handleSave, bg: "#00be0d", hover: "#0284c7" },
  ] : [
    { label: "CLOSE", onClick: () => navigate("/room-master"), bg: "#ff0000", hover: "#cc0000" },
    { label: "PAY", onClick: handleSave, bg: "#00be0d", hover: "#006600" },
  ];

  return (
    <Box sx={{ py: 1, px: { xs: 1, md: 2 } }}>
      <Box sx={{ border: PANEL_BORDER, bgcolor: PANEL_BG, mb: 1 }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: "#fff", fontWeight: "500", fontSize: "15px" }}>
            Expenses Entry Page{form.id ? ` - EDIT ${form.voucher_no || ""}` : ""}
          </Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          {/* left: Hotel Date Account / Head Mode / Sub-Head Amount / Remarks; right of it: bill image, buttons, amount boxes */}
          <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: { xs: "stretch", md: "flex-end" }, gap: 2 }}>
            <Box sx={{
              flex: { md: "0 0 476px" }, minWidth: 0, display: "grid", columnGap: 1, rowGap: 0.8,
              gridTemplateColumns: "minmax(0, 1.32fr) minmax(0, 1fr) minmax(0, 1.5fr)",
              gridTemplateAreas: {
                xs: '"hotel hotel date" "account account account" "head head head" "mode mode mode" "sub sub sub" "amount amount amount" "remarks remarks remarks"',
                sm: '"hotel date account" "head head mode" "sub sub amount" "remarks remarks remarks"',
              },
            }}>
              {[
                ["hotel", select("Hotel Name", "expense_hotel_id", hotels.map((h) => ({ value: h.id, label: h.hotel_name })), { empty: "Create Hotel in Masters > Expenses" })],
                ["date", input("Date", "expense_date", { type: "date" })],
                ["account", select("Account Name", "expense_account_id", accounts.map((a) => ({ value: a.id, label: a.account_name })), { empty: "Create Account in Masters > Expenses" })],
                ["head", select("Head Name", "expense_head_id", hotelHeads.map((h) => ({ value: h.id, label: h.head_name })), { disabled: !form.expense_hotel_id, empty: "No Head for this Hotel" })],
                ["mode", select("Mode", "pay_mode", modes.map((m) => ({ value: m, label: m })), { disabled: !form.expense_account_id, empty: "No Mode for this Account", note: available != null && moneyNote(`Total ${form.pay_mode}`, available, "#ff9f43") })],
                ["sub", select("Sub-Head", "expense_sub_head_id", headSubs.map((s) => ({ value: s.id, label: s.sub_head_name })), { disabled: !form.expense_head_id, empty: "No Sub-Head for this Head" })],
                ["amount", input("Amount", "amount", { note: remaining != null && moneyNote("Balance", remaining, "#FFD700") })],
                ["remarks", input("Remarks", "remarks", { rows: 3 })],
              ].map(([area, node]) => <Box key={area} sx={{ gridArea: area, minWidth: 0 }}>{node}</Box>)}
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column" }}>
              <Typography sx={{ color: LABEL_COLOR, fontSize: "11px", height: "20px", lineHeight: "20px" }}>Bill Image</Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, height: "32px" }}>
                <Tooltip title="Upload image (camera / gallery)">
                  <IconButton onClick={() => fileRef.current?.click()}
                    sx={{ width: 32, height: 32, borderRadius: 0, background: "linear-gradient(180deg, #1fa3a3 0%, #11666d 50%, #0b3c47 100%)", color: "#fff", border: FIELD_BORDER, "&:hover": { filter: "brightness(1.15)" } }}>
                    <AddPhotoAlternateIcon sx={{ fontSize: 20 }} />
                  </IconButton>
                </Tooltip>
                {shownImage && (
                  shownIsPdf ? (
                    <Box component="a" href={file ? undefined : shownImage} target="_blank" rel="noreferrer"
                      sx={{ height: 32, px: 1, display: "flex", alignItems: "center", border: FIELD_BORDER, color: "#ff6b6b", fontWeight: "bold", fontSize: 12, textDecoration: "none" }}>
                      PDF
                    </Box>
                  ) : (
                    <Tooltip title="Click to view">
                      <Box component="img" src={shownImage} alt="bill" onClick={() => setViewOpen(true)}
                        sx={{ width: 32, height: 32, objectFit: "cover", border: FIELD_BORDER, cursor: "zoom-in" }} />
                    </Tooltip>
                  )
                )}
                {file && (
                  <Tooltip title="Remove">
                    <IconButton size="small" onClick={clearFile} sx={{ color: "#ff6b6b" }}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
                  </Tooltip>
                )}
              </Box>
            </Box>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden
              onChange={(e) => setFile(e.target.files?.[0] || null)} />

            <Box sx={{ display: "flex", gap: 1 }}>
              {/* same glass buttons as the Booking Details panel (Advance / Check Out) */}
              {buttons.map((b) => (
                <Button key={b.label} onClick={b.onClick} disabled={saving}
                  sx={{ ...glassBtn(b.bg, "34px"), minWidth: "110px" }}>
                  {b.label}
                </Button>
              ))}
            </Box>

            {/* account boxes + total: superadmin only */}
            {isSuperAdmin && <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "flex-end", columnGap: 1, rowGap: 1 }}>
              {accountBoxes.map(([name, modeTotals], i) => amountCard(name, Object.values(modeTotals).reduce((x, y) => x + y, 0),
                Object.entries(modeTotals).map(([m, v]) => [m, v, moneyLeft[name]?.[m]]), ["#00d7d7", "#ff9f43", "#b388ff"][i % 3]))}
              {amountCard("TOTAL EXPENSES", null, [[`TOTAL (${rows.length})`, total]], "#FFD700")}
            </Box>}
          </Box>
        </Box>
      </Box>

      {/* big view of the bill image */}
      <Dialog open={viewOpen && !!shownImage && !shownIsPdf} onClose={() => setViewOpen(false)} maxWidth="lg"
        PaperProps={{ sx: { bgcolor: PANEL_BG, border: PANEL_BORDER, borderRadius: 0, m: 1 } }}>
        <Box sx={{ display: "flex", justifyContent: "flex-end", ...headBar }}>
          <IconButton size="small" onClick={() => setViewOpen(false)} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
        </Box>
        <Box component="img" src={shownImage} alt="bill" sx={{ display: "block", maxWidth: "90vw", maxHeight: "85vh", objectFit: "contain" }} />
      </Dialog>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1, flexWrap: "wrap" }}>
        {/* admin / user: only TODAY and YESTERDAY (no From-To dates, no THIS MONTH) */}
        {isSuperAdmin && (<>
          <Typography sx={{ color: LABEL_COLOR, fontSize: "12px" }}>From</Typography>
          <TextField type="date" size="small" value={fromDate} onChange={(e) => setFromDate(e.target.value)} sx={{ ...inputSx, flex: "0 0 160px" }} />
          <Typography sx={{ color: LABEL_COLOR, fontSize: "12px" }}>To</Typography>
          <TextField type="date" size="small" value={toDate} onChange={(e) => setToDate(e.target.value)} sx={{ ...inputSx, flex: "0 0 160px" }} />
        </>)}
        <DateRangeButtons from={fromDate} to={toDate} height={32} only={isSuperAdmin ? undefined : ["TODAY", "YESTERDAY"]} onChange={(f, t) => { setFromDate(f); setToDate(t); }} />
        {isSuperAdmin && <Box sx={{ ml: "auto", border: PANEL_BORDER, bgcolor: PANEL_BG, px: 2, height: "32px", boxSizing: "border-box", display: "flex", alignItems: "center" }}>
          <Typography sx={{ color: "#FFD700", fontSize: "13px", fontWeight: "500" }}>
            TOTAL EXPENSES: {Number(total).toFixed(2)} ({rows.length})
          </Typography>
        </Box>}
      </Box>

      <Box sx={{ border: PANEL_BORDER, borderRadius: "0px", overflow: "hidden", bgcolor: PANEL_BG }}>
        <TableContainer sx={{
          maxHeight: "calc(100vh - 200px)",
          "&::-webkit-scrollbar": { height: "4px", width: "8px" },
          "&::-webkit-scrollbar-track": { bgcolor: "#0b1120" },
          "&::-webkit-scrollbar-thumb": { bgcolor: "#1c2b4d", borderRadius: "4px" },
        }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {["Exp Date", "Hotel Name", "Head Name", "Sub Head Name", "Remarks", "Exp Amount", "Mode", "Account Name", "Image", "User Name", "Vocher No"].map((h) => (
                  <TableCell key={h} sx={h === "Remarks" ? { ...headerStyle, width: "auto", minWidth: 220 } : headerStyle}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={11} align="center" sx={{ py: 5, color: "#8faac8", border: "none" }}>No expenses found</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.id} hover onClick={() => setSelectedRow(r.id)} onDoubleClick={() => openRow(r)}
                  sx={{
                    cursor: "pointer",
                    ...(selectedRow === r.id ? { "& td": { bgcolor: "#FF4D4D !important", color: "#FFFFFF !important", fontWeight: "bold" } } : {}),
                  }}>
                  <TableCell sx={cellStyle}>{r.expense_date ? dayjs(r.expense_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={leftCell}>{r.hotel_name || "-"}</TableCell>
                  <TableCell sx={leftCell}>{r.head_name || "-"}</TableCell>
                  <TableCell sx={leftCell}>{r.sub_head_name || "-"}</TableCell>
                  <TableCell sx={{ ...leftCell, whiteSpace: "normal", wordBreak: "break-word" }}>{remarksOf(r) || "-"}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right", pr: "4px", color: "#FFD700" }}>{parseFloat(r.amount || 0).toFixed(2)}</TableCell>
                  <TableCell sx={cellStyle}>{r.pay_mode || "-"}</TableCell>
                  <TableCell sx={leftCell}>{r.account_name || "-"}</TableCell>
                  <TableCell sx={cellStyle}>
                    {r.image ? (
                      <a href={imageUrl(r.image)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: "#4B90FC", fontWeight: "bold" }}>VIEW</a>
                    ) : "-"}
                  </TableCell>
                  <TableCell sx={leftCell}>{r.user_name || "-"}</TableCell>
                  <TableCell sx={{ ...leftCell, color: "#FFD700" }}>{r.voucher_no || "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}