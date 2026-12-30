import React, { useEffect, useState } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  CircularProgress, Dialog, DialogContent, Select, MenuItem,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, LABEL_COLOR, PANEL_BG, PANEL_BORDER, headBar, glassBtn } from "../../components/common/formTheme";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Payment Receipts: money received from outside (not a room guest). The form opens from this report (NEW, or a
// click on a row to edit). Each receipt is also a Day Transaction row, so it counts in Day Transaction, Amount
// Date Wise (per account), Month Wise etc. Only Admin / Super Admin can save, edit or delete.

const darkInputStyle = {
  bgcolor: "transparent", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", height: "28px",
  "& .MuiInputBase-root": { height: "28px", color: "#fff", fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" },
  "& .MuiSelect-icon": { color: "#8faac8" },
  "& .MuiSelect-select": { color: "#fff", fontSize: "12px", py: "4px" },
};
const head = {
  bgcolor: "#0b3d63 !important", color: "#fff", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 1.5,
};
const cell = { color: "#fff", fontSize: "11px", fontWeight: 500, border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.5 };
const right = { ...cell, textAlign: "right" };
const totalCell = { ...right, fontWeight: "bold", bgcolor: "#0d2a45 !important", position: "sticky", bottom: 0 };
const num = (v) => parseFloat(v || 0) || 0;
const money = (v) => num(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");
const fmtTime = (t) => (t ? dayjs(`2000-01-01 ${t}`).format("hh:mm A") : "");
const greenBtn = { bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#1e7e34" } };
const tealBtn = { bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#006666" } };

// form: same look as the Reservation Page (teal head bar, dark 32px boxes, glass buttons)
const fLabel = { color: LABEL_COLOR, fontSize: "11px", height: "20px", lineHeight: "20px", whiteSpace: "nowrap", display: "block" };
const fInput = {
  background: FIELD_BG, boxShadow: FIELD_SHADOW, border: FIELD_BORDER, borderRadius: "0px",
  height: "32px", boxSizing: "border-box",
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiOutlinedInput-root": { color: "#fff", height: "30px", fontSize: "12px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "2px 8px", color: "#fff", WebkitTextFillColor: "#fff", fontSize: "12px" },
  "& .MuiInputBase-input.Mui-disabled": { WebkitTextFillColor: "#8faac8", color: "#8faac8" },
  "& .MuiSelect-select": { padding: "2px 8px !important", fontSize: "12px", display: "flex", alignItems: "center", color: "#fff" },
  "& .MuiSvgIcon-root": { color: FIELD_ICON },
  "& ::-webkit-calendar-picker-indicator": { filter: "brightness(0) invert(1)", cursor: "pointer" },
};
// multi-line box: same colours, free height
const fArea = {
  ...fInput, height: "auto",
  "& .MuiOutlinedInput-root": { color: "#fff", fontSize: "12px", borderRadius: "0px", padding: "6px 8px" },
  "& .MuiInputBase-input": { padding: 0, color: "#fff", WebkitTextFillColor: "#fff", fontSize: "12px" },
};
const menuProps = { PaperProps: { sx: { bgcolor: "#0c2139", color: "#fff", border: FIELD_BORDER, "& .MuiMenuItem-root": { fontSize: "12px" } } } };

const HEADS = ["Receipt No", "Date / Time", "Name", "Address", "Description", "Pay Mode", "Account", "Amount", "User Name"];
const MODES = ["CASH", "UPI", "CARD", "BANK", "CHEQUE"];

const emptyForm = () => ({
  name: "", address: "", description: "",
  receipt_date: dayjs().format("YYYY-MM-DD"), receipt_time: dayjs().format("HH:mm"),
  amount: "", pay_mode: "", account_id: "",
});

export default function PaymentReceiptsReport() {
  const navigate = useNavigate();
  const [from, setFrom] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(dayjs().format("YYYY-MM-DD"));
  const [payMode, setPayMode] = useState("ALL");
  const [account, setAccount] = useState("ALL");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const userName = (localStorage.getItem("user_name") || localStorage.getItem("username") || localStorage.getItem("name") || "").toUpperCase();

  const fetchReport = async (pm = payMode, acc = account) => {
    setLoading(true);
    try {
      const params = { pay_mode: pm, account: acc };
      if (from) params.from = from;
      if (to) params.to = to;
      if (search.trim()) params.search = search.trim();
      const res = await api.get("api/payment-receipts", params, true);
      setRows(res?.data?.data || []);
      setTotals(res?.data?.totals || {});
      setAccounts(res?.data?.accounts || []);
      setCanManage(!!res?.data?.can_manage);
    } catch (e) {
      toast.error("Failed to load Payment Receipts");
      setRows([]);
      setTotals({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNew = () => {
    setEditId(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (r) => {
    if (!canManage) return;
    setEditId(r.id);
    setForm({
      name: r.name || "", address: r.address || "", description: r.description || "",
      receipt_date: r.receipt_date ? dayjs(r.receipt_date).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
      receipt_time: r.receipt_time ? String(r.receipt_time).slice(0, 5) : "",
      amount: r.amount ?? "", pay_mode: r.pay_mode || "", account_id: r.account_id || "",
    });
    setFormOpen(true);
  };

  // CASH has no account: picking CASH clears the account
  const set = (k) => (e) => setForm((f) => ({
    ...f, [k]: e.target.value, ...(k === "pay_mode" && e.target.value === "CASH" ? { account_id: "" } : {}),
  }));

  const save = async () => {
    if (!form.name.trim()) return toast.error("Enter the Name");
    if (!(num(form.amount) > 0)) return toast.error("Enter the Present Paid amount");
    if (!form.pay_mode) return toast.error("Select the Payment Mode");
    if (!form.receipt_date) return toast.error("Select the Receipt Date");
    setSaving(true);
    try {
      const payload = { ...form, amount: num(form.amount), account_id: form.pay_mode === "CASH" ? null : (form.account_id || null) };
      const res = editId
        ? await api.put(`api/payment-receipts/${editId}`, payload, true)
        : await api.post("api/payment-receipts", payload, true);
      toast.success(res?.data?.message || "Saved");
      setFormOpen(false);
      fetchReport();
    } catch (e) {
      const d = e?.response?.data;
      toast.error(d?.message || (d?.errors && Object.values(d.errors)[0]?.[0]) || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const r = rows.find((x) => x.id === editId);
    if (!await appConfirm(`Delete payment receipt ${r?.receipt_no || ""}? Its Day Transaction entry is removed too.`)) return;
    setSaving(true);
    try {
      const res = await api.delete(`api/payment-receipts/${editId}`, null, true);
      toast.success(res?.data?.message || "Deleted");
      setFormOpen(false);
      fetchReport();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Delete failed");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    if (rows.length === 0) return toast.info("No rows to export");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [HEADS.map(esc).join(",")];
    rows.forEach((r) => {
      lines.push([r.receipt_no, `${fmtDate(r.receipt_date)} ${fmtTime(r.receipt_time)}`, r.name, r.address, r.description,
        r.pay_mode, r.account_name, num(r.amount).toFixed(2), r.user_name].map(esc).join(","));
    });
    lines.push(["TOTAL", "", "", "", "", "", "", num(totals.total).toFixed(2), ""].map(esc).join(","));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payment_receipts_${dayjs().format("YYYY-MM-DD")}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  };

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", p: 1 }}>
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Receipt Pay and Reports
          </Typography>
        </Box>
      </Box>

      {/* Filters */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, mb: 1.5, borderRadius: "8px", border: "1px solid #1c2b4d" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>From:</Typography>
            <TextField type="date" size="small" value={from} onChange={(e) => setFrom(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>To:</Typography>
            <TextField type="date" size="small" value={to} onChange={(e) => setTo(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Pay Mode:</Typography>
            <Select size="small" value={payMode} onChange={(e) => { setPayMode(e.target.value); fetchReport(e.target.value); }}
              sx={{ ...darkInputStyle, width: "110px" }}>
              <MenuItem value="ALL">ALL</MenuItem>
              {MODES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </Select>
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Account:</Typography>
            <Select size="small" value={account} onChange={(e) => { setAccount(e.target.value); fetchReport(payMode, e.target.value); }}
              sx={{ ...darkInputStyle, width: "130px" }}>
              <MenuItem value="ALL">ALL</MenuItem>
              {accounts.map((a) => <MenuItem key={a.id} value={a.account_name}>{a.account_name}</MenuItem>)}
            </Select>
          </Box>
          <TextField size="small" value={search} placeholder="Name / Receipt No / Description"
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") fetchReport(); }}
            sx={{ ...darkInputStyle, width: "230px" }} />
          <Button variant="contained" onClick={() => fetchReport()} disabled={loading} sx={greenBtn}>SHOW</Button>
          {canManage && (
            <Button variant="contained" onClick={openNew} sx={{ ...greenBtn, bgcolor: "#1565c0", "&:hover": { bgcolor: "#0d47a1" } }}>+ NEW</Button>
          )}
          <Button variant="contained" onClick={exportCsv} sx={{ ...greenBtn, bgcolor: "#2e7d32" }}>EXCEL</Button>
          <Button variant="contained" onClick={() => navigate("/room-master")} sx={tealBtn}>CLOSE</Button>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 4, mt: 1.5 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Receipts: <b style={{ color: "#fff" }}>{rows.length}</b></Typography>
          {MODES.map((m) => (
            <Typography key={m} sx={{ color: "#8faac8", fontSize: "13px" }}>{m}: <b style={{ color: "#fff" }}>{money(totals[m.toLowerCase()])}</b></Typography>
          ))}
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Total: <b style={{ color: "#4caf50" }}>{money(totals.total)}</b></Typography>
        </Box>
      </Box>

      {/* Report */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <TableContainer sx={{ maxHeight: "calc(100vh - 260px)", overflowX: "auto" }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>{HEADS.map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={HEADS.length} sx={{ ...cell, py: 4 }}><CircularProgress size={24} sx={{ color: "#ffd700" }} /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={HEADS.length} sx={{ ...cell, py: 4, color: "#8faac8" }}>No payment receipts found.</TableCell></TableRow>
              ) : (
                <>
                  {rows.map((r) => (
                    <TableRow key={r.id} onClick={() => openEdit(r)}
                      sx={{ cursor: canManage ? "pointer" : "default", "&:hover": { bgcolor: "#16233d" } }}>
                      <TableCell sx={{ ...cell, color: "#ffd700", fontWeight: "bold" }}>{r.receipt_no}</TableCell>
                      <TableCell sx={cell}>{fmtDate(r.receipt_date)} {fmtTime(r.receipt_time)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left", whiteSpace: "normal", maxWidth: 220 }}>{r.address}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left", whiteSpace: "normal", maxWidth: 280 }}>{r.description}</TableCell>
                      <TableCell sx={cell}>{r.pay_mode}</TableCell>
                      <TableCell sx={cell}>{r.account_name || "-"}</TableCell>
                      <TableCell sx={{ ...right, color: "#4caf50", fontWeight: "bold" }}>{money(r.amount)}</TableCell>
                      <TableCell sx={cell}>{r.user_name}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={7} sx={{ ...totalCell, textAlign: "right" }}>TOTAL</TableCell>
                    <TableCell sx={{ ...totalCell, color: "#4caf50" }}>{money(totals.total)}</TableCell>
                    <TableCell sx={totalCell} />
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Payment Receipt Page (form) */}
      <Dialog open={formOpen} onClose={() => !saving && setFormOpen(false)} maxWidth={false}
        PaperProps={{ sx: { width: 490, maxWidth: "94vw", m: 1, bgcolor: PANEL_BG, color: "#e0e6f0", border: PANEL_BORDER, borderRadius: 0 } }}>
        <Box sx={{ ...headBar, py: 0.8, px: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography sx={{ fontSize: "15px", fontWeight: 500, color: "#fff" }}>
            Payment Receipt Page{editId ? ` — ${rows.find((x) => x.id === editId)?.receipt_no || ""}` : ""}
          </Typography>
          <Box onClick={() => !saving && setFormOpen(false)} sx={{ cursor: "pointer", color: "#fff", fontSize: "18px", lineHeight: 1, "&:hover": { color: "#ff5555" } }}>✕</Box>
        </Box>
        <DialogContent sx={{ px: 2, pt: "8px !important", pb: 2 }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 2.5, rowGap: 0.8 }}>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Typography sx={fLabel}>Name</Typography>
              <TextField fullWidth size="small" value={form.name} onChange={set("name")} sx={fInput} autoFocus />
            </Box>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Typography sx={fLabel}>Address</Typography>
              <TextField fullWidth size="small" value={form.address} onChange={set("address")} sx={fInput} />
            </Box>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Typography sx={fLabel}>Description</Typography>
              <TextField fullWidth multiline rows={3} value={form.description} onChange={set("description")} sx={fArea} />
            </Box>
            <Box>
              <Typography sx={fLabel}>Receipt Date</Typography>
              <TextField fullWidth type="date" size="small" value={form.receipt_date} onChange={set("receipt_date")} sx={fInput} />
            </Box>
            <Box>
              <Typography sx={fLabel}>Receipt Time</Typography>
              <TextField fullWidth type="time" size="small" value={form.receipt_time} onChange={set("receipt_time")} sx={fInput} />
            </Box>
            <Box>
              <Typography sx={fLabel}>Present Paid</Typography>
              <TextField fullWidth size="small" type="number" value={form.amount} onChange={set("amount")}
                placeholder="0" inputProps={{ min: 0, step: "0.01" }} sx={fInput} />
            </Box>
            <Box>
              <Typography sx={fLabel}>User Name</Typography>
              <TextField fullWidth size="small" disabled
                value={editId ? (rows.find((x) => x.id === editId)?.user_name || "") : userName} sx={fInput} />
            </Box>
            <Box>
              <Typography sx={fLabel}>Payment Mode</Typography>
              <Select fullWidth size="small" displayEmpty value={form.pay_mode} onChange={set("pay_mode")} sx={fInput} MenuProps={menuProps}>
                <MenuItem value=""><i>SELECT MODE</i></MenuItem>
                {MODES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
              </Select>
            </Box>
            {form.pay_mode !== "CASH" && (
            <Box>
              <Typography sx={fLabel}>Account Name</Typography>
              <Select fullWidth size="small" displayEmpty value={form.account_id} onChange={set("account_id")} sx={fInput} MenuProps={menuProps}>
                <MenuItem value=""><i>SELECT ACCOUNT</i></MenuItem>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.account_name}</MenuItem>)}
              </Select>
            </Box>
            )}
          </Box>

          <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 2.5 }}>
            {editId && (
              <Button onClick={remove} disabled={saving} sx={{ ...glassBtn("#ff9800", "34px"), minWidth: 110 }}>Delete</Button>
            )}
            <Button onClick={() => setFormOpen(false)} disabled={saving} sx={{ ...glassBtn("#ff0000", "34px"), minWidth: 110 }}>Close</Button>
            <Button onClick={save} disabled={saving} sx={{ ...glassBtn("#00be0d", "34px"), minWidth: 110 }}>
              {saving ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : editId ? "Update" : "Save"}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
