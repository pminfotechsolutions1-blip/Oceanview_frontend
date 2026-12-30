import React, { useState, useEffect, useMemo } from "react";
import {
  Box, Typography, Button, TextField, MenuItem, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import API from "../../API/API";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import { darkField, headCell, bodyCell, fieldLabel, smallBtn, money, today, fmtDate, fmtDateTime, downloadCsv } from "./stockShared";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

const PAY_MODES = ["CASH", "UPI"];
// older check-in complimentary sales start with "COMPLIMENTARY - " (already shown in Pay Mode)
const cleanRemarks = (r) => String(r || "").replace(/^COMPLIMENTARY\s*-\s*/i, "");
const emptyForm = () => ({ sale_date: today(), stock_item_id: "", qty: "", rate: "", pay_mode: "", remarks: "" });

/**
 * mode="create": the sale form only (also used to edit a sale opened from the report).
 * mode="report": sale report with filters, summary cards and the sales list.
 */
export default function StockSales({ mode = "create", editSale = null, onDone, onEdit, reloadKey = 0 }) {
  // only admin / super admin may change the sale date; a user always sells on today's date
  const role = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");
  const isAdmin = role === "admin" || role === "superadmin";
  const [stock, setStock] = useState([]); // items with balance
  const [form, setForm] = useState(emptyForm());
  const [editId, setEditId] = useState(null);
  const [editOldQty, setEditOldQty] = useState(0);
  const [saving, setSaving] = useState(false);

  const [fromDate, setFromDate] = useState(today());
  const [toDate, setToDate] = useState(today());
  const [itemFilter, setItemFilter] = useState("");
  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState({ sales: 0, total_qty: 0, total_amount: 0, by_item: [], by_pay_mode: [] });
  const [loading, setLoading] = useState(false);

  const fetchStock = async () => {
    try {
      const res = await api.get("api/stock-balance");
      setStock(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSales = async (f = fromDate, t = toDate, item = itemFilter) => {
    setLoading(true);
    try {
      const params = { from_date: f, to_date: t };
      if (item) params.stock_item_id = item;
      const res = await api.get("api/stock-sales", params);
      const body = res?.data || {};
      setSales(Array.isArray(body.data) ? body.data : []);
      setSummary(body.summary || { sales: 0, total_qty: 0, total_amount: 0, by_item: [], by_pay_mode: [] });
    } catch (e) {
      console.error(e);
      toast.error("Failed to load sales");
      setSales([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  useEffect(() => {
    if (mode === "report") fetchSales(fromDate, toDate, itemFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, fromDate, toDate, itemFilter, reloadKey]);

  // a sale opened from the report's Edit button
  useEffect(() => {
    if (mode !== "create" || !editSale) return;
    setEditId(editSale.id);
    setEditOldQty(parseInt(editSale.qty, 10) || 0);
    setForm({
      sale_date: dayjs(editSale.sale_date).format("YYYY-MM-DD"),
      stock_item_id: editSale.stock_item_id,
      _orig_item: editSale.stock_item_id,
      qty: String(editSale.qty),
      rate: String(editSale.rate),
      pay_mode: PAY_MODES.includes(editSale.pay_mode) ? editSale.pay_mode : "",
      remarks: editSale.remarks || "",
    });
  }, [mode, editSale]);

  const selected = useMemo(() => stock.find((s) => String(s.stock_item_id) === String(form.stock_item_id)), [stock, form.stock_item_id]);
  // while editing, this sale's own qty is still counted as sold
  const available = selected ? selected.balance + (editId && String(selected.stock_item_id) === String(form._orig_item) ? editOldQty : 0) : 0;
  const amount = (parseInt(form.qty, 10) || 0) * (parseFloat(form.rate) || 0);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  // a free item (rate 0, e.g. complimentary water bottle) needs no pay mode
  const isFreeItem = !!selected && (parseFloat(selected.price) || 0) <= 0;

  const onItemChange = (id) => {
    const it = stock.find((s) => String(s.stock_item_id) === String(id));
    const free = it && (parseFloat(it.price) || 0) <= 0;
    setForm((p) => ({
      ...p,
      stock_item_id: id,
      rate: it ? String(it.price) : "",
      pay_mode: free ? "COMPLIMENTARY" : (p.pay_mode === "COMPLIMENTARY" ? "" : p.pay_mode),
    }));
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditId(null);
    setEditOldQty(0);
    if (onDone) onDone();
  };

  const handleSave = async () => {
    if (!form.stock_item_id) return toast.error("Select the item");
    const qty = parseInt(form.qty, 10);
    if (!(qty > 0)) return toast.error("Enter qty");
    if (qty > available) return toast.error(`Only ${available} ${selected?.item_name || ""} in stock`);
    if (form.rate === "" || isNaN(parseFloat(form.rate)) || parseFloat(form.rate) < 0) return toast.error("Enter rate");
    if (!isFreeItem && !form.pay_mode) return toast.error("Select pay mode");

    const payload = {
      sale_date: form.sale_date,
      stock_item_id: form.stock_item_id,
      qty,
      rate: parseFloat(form.rate),
      pay_mode: isFreeItem ? "COMPLIMENTARY" : (form.pay_mode || null),
      remarks: form.remarks.trim() || null,
    };

    setSaving(true);
    try {
      const res = editId ? await api.put(`api/stock-sales/${editId}`, payload) : await api.post("api/stock-sales", payload);
      if (!res) return;
      toast.success(editId ? "Sale updated" : "Sale saved");
      resetForm();
      fetchStock();
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to save sale");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!await appConfirm(`Delete sale of ${s.qty} ${s.item_name} (Rs. ${money(s.amount)})?`)) return;
    try {
      const res = await api.delete(`api/stock-sales/${s.id}`);
      if (!res) return;
      toast.success("Sale deleted");
      fetchStock();
      fetchSales();
    } catch (e) {
      console.error(e);
    }
  };

  const exportCsv = () => {
    if (!sales.length) return toast.info("No rows to export");
    downloadCsv(`stock-sales-${fromDate}-to-${toDate}.csv`,
      ["Date", "Item", "Qty", "Rate", "Amount", "Pay Mode", "Remarks", "Sold By", "Entered At"],
      sales.map((s) => [fmtDate(s.sale_date), s.item_name, s.qty, money(s.rate), money(s.amount), s.pay_mode || "", cleanRemarks(s.remarks), s.user_name || "", fmtDateTime(s.created_at)]));
  };

  /* ---------- Sale create form ---------- */
  if (mode === "create") {
    return (
      <Box sx={{ maxWidth: 760, mx: "auto", border: `1px solid ${editId ? "#00d7d7" : "#4D5E69"}`, bgcolor: "#111C31" }}>
        <Box sx={{ px: 2.5, py: 1.2, borderBottom: "1px solid #4D5E69", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography sx={{ fontSize: "14px", color: editId ? "#00d7d7" : "#ffffff", fontWeight: 700 }}>
            {editId ? `EDIT SALE #${editId}` : "NEW SALE"}
          </Typography>
          {selected && (
            <Typography sx={{ fontSize: "12px", fontWeight: 700, color: available > 0 ? "#4caf50" : "#ff4d4d" }}>
              Available Stock: {available}
            </Typography>
          )}
        </Box>

        {/* row 1: Date | Item, row 2: Qty | Rate | Pay Mode, row 3: Remarks */}
        <Box sx={{ p: 2.5, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(6, 1fr)" }, gap: 2 }}>
          <Box sx={{ gridColumn: { sm: "span 2" } }}>
            <Typography sx={fieldLabel}>DATE</Typography>
            <TextField type="date" size="small" fullWidth value={form.sale_date} disabled={!isAdmin}
              onChange={(e) => isAdmin && e.target.value && setField("sale_date", e.target.value)}
              sx={{ ...darkField, "& .Mui-disabled": { WebkitTextFillColor: "#D1D3D4 !important", cursor: "not-allowed" } }} />
          </Box>
          <Box sx={{ gridColumn: { sm: "span 4" } }}>
            <Typography sx={fieldLabel}>ITEM</Typography>
            <TextField select size="small" fullWidth value={form.stock_item_id} onChange={(e) => onItemChange(e.target.value)} sx={darkField} SelectProps={{ displayEmpty: true }}>
              <MenuItem value=""><em style={{ color: "#8899bb" }}>Select item</em></MenuItem>
              {stock.map((s) => (
                <MenuItem key={s.stock_item_id} value={s.stock_item_id} disabled={s.balance <= 0 && String(s.stock_item_id) !== String(form._orig_item)}>
                  {s.item_name} &nbsp;<span style={{ color: s.balance > 0 ? "#4caf50" : "#ff4d4d", fontSize: "11px" }}>(Stock: {s.balance})</span>
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <Box sx={{ gridColumn: { sm: "span 2" } }}>
            <Typography sx={fieldLabel}>QTY</Typography>
            <TextField type="number" size="small" fullWidth value={form.qty} onChange={(e) => setField("qty", e.target.value.replace(/[^0-9]/g, ""))} inputProps={{ min: 1, style: { textAlign: "center" } }} sx={darkField} />
          </Box>
          <Box sx={{ gridColumn: { sm: "span 2" } }}>
            <Typography sx={fieldLabel}>RATE</Typography>
            {/* rate comes from the item master; not editable here */}
            <TextField size="small" fullWidth value={form.rate} InputProps={{ readOnly: true }} inputProps={{ tabIndex: -1, style: { textAlign: "right", cursor: "not-allowed" } }} sx={{ ...darkField, "& .MuiOutlinedInput-root": { ...(darkField["& .MuiOutlinedInput-root"] || {}), opacity: 0.75 } }} />
          </Box>
          <Box sx={{ gridColumn: { sm: "span 2" } }}>
            <Typography sx={fieldLabel}>PAY MODE</Typography>
            {isFreeItem ? (
              <TextField size="small" fullWidth value="COMPLIMENTARY" InputProps={{ readOnly: true }}
                inputProps={{ tabIndex: -1, style: { color: "#4caf50", fontWeight: 700, cursor: "not-allowed" } }} sx={darkField} />
            ) : (
              <TextField select size="small" fullWidth value={form.pay_mode} onChange={(e) => setField("pay_mode", e.target.value)} sx={darkField} SelectProps={{ displayEmpty: true }}>
                <MenuItem value=""><em style={{ color: "#8899bb" }}>Select pay mode</em></MenuItem>
                {PAY_MODES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
              </TextField>
            )}
          </Box>
          <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
            <Typography sx={fieldLabel}>REMARKS</Typography>
            <TextField size="small" fullWidth value={form.remarks} onChange={(e) => setField("remarks", e.target.value)} placeholder="Optional" sx={darkField} />
          </Box>
        </Box>

        <Box sx={{ px: 2.5, py: 1.5, borderTop: "1px solid #4D5E69", display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, height: 38 }}>
            <Typography sx={{ fontSize: "13px", fontWeight: 700, color: "#8faac8", lineHeight: 1, letterSpacing: "0.5px" }}>TOTAL :</Typography>
            <Typography sx={{ fontSize: "20px", fontWeight: 800, color: "#00d7d7", lineHeight: 1 }}>₹ {money(amount)}</Typography>
          </Box>
          <Box sx={{ ml: "auto", display: "flex", gap: 1.5 }}>
            <Button onClick={resetForm} sx={{ color: "#D1D3D4", border: "1px solid #4D5E69", minWidth: 100, height: 38 }}>
              {editId ? "Cancel Edit" : "Clear"}
            </Button>
            <Button variant="contained" onClick={handleSave} disabled={saving}
              sx={{ bgcolor: "#4caf50", color: "#fff", minWidth: 120, height: 38, "&:hover": { bgcolor: "#43a047" } }}>
              {saving ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : editId ? "Update" : "Save Sale"}
            </Button>
          </Box>
        </Box>
      </Box>
    );
  }

  /* ---------- Sale report ---------- */
  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2, mb: 1.5, flexWrap: "wrap" }}>
        <Box>
          <Typography sx={fieldLabel}>FROM</Typography>
          <TextField type="date" size="small" value={fromDate} onChange={(e) => e.target.value && setFromDate(e.target.value)} sx={{ width: 160, ...darkField }} />
        </Box>
        <Box>
          <Typography sx={fieldLabel}>TO</Typography>
          <TextField type="date" size="small" value={toDate} onChange={(e) => e.target.value && setToDate(e.target.value)} sx={{ width: 160, ...darkField }} />
        </Box>
        <Box>
          <Typography sx={fieldLabel}>ITEM</Typography>
          <TextField select size="small" value={itemFilter} onChange={(e) => setItemFilter(e.target.value)} sx={{ width: 190, ...darkField }} SelectProps={{ displayEmpty: true }}>
            <MenuItem value="">All Items</MenuItem>
            {stock.map((s) => <MenuItem key={s.stock_item_id} value={s.stock_item_id}>{s.item_name}</MenuItem>)}
          </TextField>
        </Box>
        <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
          <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={() => { fetchStock(); fetchSales(); }} sx={smallBtn}>Refresh</Button>
          <Button size="small" startIcon={<FileDownloadIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={exportCsv} sx={smallBtn}>Export</Button>
        </Box>
      </Box>

      {/* Summary cards */}
      <Box sx={{ display: "flex", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
        <Box sx={{ border: "1px solid #ffeb3b", bgcolor: "rgba(255,235,59,0.08)", px: 1.5, py: 0.6, minWidth: 150 }}>
          <Typography sx={{ fontSize: "11px", color: "#8faac8", fontWeight: 700 }}>TOTAL SALE</Typography>
          <Typography sx={{ fontSize: "13px" }}>Qty: <b>{summary.total_qty}</b> &nbsp;|&nbsp; <b style={{ color: "#ffeb3b", fontSize: "15px" }}>{money(summary.total_amount)}</b></Typography>
        </Box>
        {(summary.by_item || []).map((t) => (
          <Box key={t.item_name} sx={{ border: "1px solid #ff9800", bgcolor: "rgba(255,152,0,0.08)", px: 1.5, py: 0.6, minWidth: 140 }}>
            <Typography sx={{ fontSize: "11px", color: "#8faac8", fontWeight: 700 }}>{t.item_name}</Typography>
            <Typography sx={{ fontSize: "13px" }}>Qty: <b style={{ fontSize: "15px" }}>{t.qty}</b> &nbsp;|&nbsp; <b style={{ color: "#ffeb3b" }}>{money(t.amount)}</b></Typography>
          </Box>
        ))}
        {(summary.by_pay_mode || []).map((p) => (
          <Box key={p.pay_mode} sx={{ border: `1px solid ${p.pay_mode === "COMPLIMENTARY" ? "#4caf50" : "#4B90FC"}`, bgcolor: "rgba(75,144,252,0.08)", px: 1.5, py: 0.6, minWidth: 100 }}>
            <Typography sx={{ fontSize: "11px", color: p.pay_mode === "COMPLIMENTARY" ? "#4caf50" : "#8faac8", fontWeight: 700 }}>{p.pay_mode}</Typography>
            <Typography sx={{ fontSize: "15px", fontWeight: 700, color: "#ffffff" }}>
              {p.pay_mode === "COMPLIMENTARY" ? `Qty ${p.qty ?? ""}` : money(p.amount)}
            </Typography>
          </Box>
        ))}
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" height={160}><CircularProgress size={28} sx={{ color: "#00d7d7" }} /></Box>
      ) : (
        <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69" }}>
          <Table size="small" sx={{ minWidth: 820 }}>
            <TableHead sx={{ bgcolor: "#131B2E" }}>
              <TableRow>
                <TableCell sx={headCell}>S.NO</TableCell>
                <TableCell sx={headCell}>DATE</TableCell>
                <TableCell sx={headCell}>ITEM</TableCell>
                <TableCell sx={headCell} align="center">QTY</TableCell>
                <TableCell sx={headCell} align="right">RATE</TableCell>
                <TableCell sx={headCell} align="right">AMOUNT</TableCell>
                <TableCell sx={headCell}>PAY MODE</TableCell>
                <TableCell sx={headCell}>REMARKS</TableCell>
                <TableCell sx={headCell}>SOLD BY</TableCell>
                <TableCell sx={headCell} align="right">ACTIONS</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sales.length === 0 ? (
                <TableRow><TableCell colSpan={10} align="center" sx={{ py: 3, color: "#8faac8", borderBottom: "none" }}>No sales for this period</TableCell></TableRow>
              ) : sales.map((s, i) => (
                <TableRow key={s.id} hover>
                  <TableCell sx={{ ...bodyCell, color: "#8faac8" }}>{i + 1}</TableCell>
                  <TableCell sx={{ ...bodyCell, whiteSpace: "nowrap" }}>{fmtDate(s.sale_date)}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 700 }}>{s.item_name}</TableCell>
                  <TableCell sx={bodyCell} align="center">{s.qty}</TableCell>
                  <TableCell sx={bodyCell} align="right">{money(s.rate)}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 700, color: "#ffeb3b" }} align="right">{money(s.amount)}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontSize: "12px", ...(s.pay_mode === "COMPLIMENTARY" && { color: "#4caf50", fontWeight: 700 }) }}>{s.pay_mode || "-"}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontSize: "12px", color: "#D1D3D4" }}>{cleanRemarks(s.remarks) || "-"}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontSize: "12px", whiteSpace: "nowrap" }}>
                    {s.user_name || "-"}
                    <Box sx={{ fontSize: "10px", color: "#8faac8" }}>{fmtDateTime(s.created_at)}</Box>
                  </TableCell>
                  <TableCell sx={{ ...bodyCell, whiteSpace: "nowrap" }} align="right">
                    {/* only admin / super admin may edit or delete a sale */}
                    {isAdmin ? (
                      <>
                        {s.pay_mode !== "COMPLIMENTARY" && onEdit && (
                          <Button size="small" sx={{ color: "#4B90FC", minWidth: 0, mr: 1 }} onClick={() => onEdit(s)}>Edit</Button>
                        )}
                        <Button size="small" sx={{ color: "#ff4d4d", minWidth: 0 }} onClick={() => handleDelete(s)}>Delete</Button>
                      </>
                    ) : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
