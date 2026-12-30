import React, { useState, useEffect, useMemo } from "react";
import {
  Box, Typography, Button, Paper, TextField, MenuItem, IconButton, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import API from "../API/API";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#00d7d7", contrastText: "#ffffff" },
    background: { default: "#0E1729", paper: "#0b1120" },
    text: { primary: "#ffffff", secondary: "#8faac8" },
  },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: "none", borderRadius: 0, fontWeight: 600 } } },
    MuiPaper: { styleOverrides: { root: { borderRadius: 0, backgroundImage: "none" } } },
  },
});

const darkField = {
  bgcolor: "#223344",
  borderRadius: "0px",
  border: "1px solid #4D5E69",
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiOutlinedInput-root": { color: "#ffffff !important", height: "32px", fontSize: "13px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "4px 8px", color: "#ffffff !important", WebkitTextFillColor: "#ffffff !important", fontSize: "13px" },
  "& .MuiSvgIcon-root": { color: "#8899bb" },
};

const headCell = { fontWeight: 700, py: 0.8, px: 1.2, color: "#8faac8", fontSize: "11px", whiteSpace: "nowrap", borderBottom: "1px solid #4D5E69" };
const bodyCell = { py: 0.6, px: 1.2, borderBottom: "1px solid #1d2a3a", verticalAlign: "middle" };
const label = { fontSize: "11px", color: "#8faac8", mb: 0.4, fontWeight: 600 };

const money = (v) => parseFloat(v || 0).toFixed(2);
const today = () => dayjs().format("YYYY-MM-DD");
const emptyRow = () => ({ stock_item_id: "", qty: "", amount: "" });
const freshRows = () => [emptyRow(), emptyRow(), emptyRow()];

export default function StockInEntry({ embedded = false }) {
  // a user sees the entries but only admin / super admin may edit or delete them
  const role = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");
  const isAdmin = role === "admin" || role === "superadmin";
  const [stockItems, setStockItems] = useState([]);

  // Entry form
  const [editId, setEditId] = useState(null);
  const [entryDate, setEntryDate] = useState(today());
  const [remarks, setRemarks] = useState("");
  const [rows, setRows] = useState(freshRows());
  const [saving, setSaving] = useState(false);

  // Saved entries list
  // the list shows one month (default: this month)
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const fromDate = `${month}-01`;
  const toDate = dayjs(fromDate).endOf("month").format("YYYY-MM-DD");
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ entries: 0, total_qty: 0, total_amount: 0 });
  const [loading, setLoading] = useState(false);

  const fetchStockItems = async () => {
    try {
      const res = await api.get("api/stock-items");
      const data = res?.data?.data || res?.data || [];
      setStockItems(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchEntries = async (f = fromDate, t = toDate) => {
    setLoading(true);
    try {
      const res = await api.get("api/stock-ins", { from_date: f, to_date: t });
      const body = res?.data || {};
      setEntries(Array.isArray(body.data) ? body.data : []);
      setSummary(body.summary || { entries: 0, total_qty: 0, total_amount: 0 });
    } catch (e) {
      console.error(e);
      toast.error("Failed to load stock in entries");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockItems();
  }, []);

  useEffect(() => {
    fetchEntries(fromDate, toDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  // entries split by date, newest date first, each with its own qty / amount total
  const dateGroups = useMemo(() => {
    const map = {};
    entries.forEach((e) => {
      const d = dayjs(e.entry_date).format("YYYY-MM-DD");
      if (!map[d]) map[d] = { date: d, list: [], qty: 0, amount: 0 };
      map[d].list.push(e);
      map[d].qty += parseInt(e.total_qty, 10) || 0;
      map[d].amount += parseFloat(e.total_amount) || 0;
    });
    return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
  }, [entries]);

  const updateRow = (idx, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const removeRow = (idx) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyRow()]));
  };

  // Item-wise qty / amount of the listed entries (e.g. WATAR BOTTLE 200, COOL DRINKS 20)
  const itemTotals = useMemo(() => {
    const map = {};
    entries.forEach((e) => (e.items || []).forEach((it) => {
      const key = it.item_name || "-";
      if (!map[key]) map[key] = { name: key, qty: 0, amount: 0 };
      map[key].qty += parseInt(it.qty, 10) || 0;
      map[key].amount += parseFloat(it.amount) || 0;
    }));
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [entries]);

  const totals = useMemo(() => rows.reduce(
    (acc, r) => ({ qty: acc.qty + (parseInt(r.qty, 10) || 0), amount: acc.amount + (parseFloat(r.amount) || 0) }),
    { qty: 0, amount: 0 }
  ), [rows]);

  const resetForm = () => {
    setEditId(null);
    setEntryDate(today());
    setRemarks("");
    setRows(freshRows());
  };

  const handleSave = async () => {
    const filled = rows.filter((r) => r.stock_item_id !== "" || r.qty !== "" || r.amount !== "");
    if (!filled.length) {
      toast.error("Add at least one item");
      return;
    }
    for (let i = 0; i < filled.length; i++) {
      const r = filled[i];
      if (!r.stock_item_id) { toast.error(`Row ${i + 1}: select the item`); return; }
      if (!(parseInt(r.qty, 10) > 0)) { toast.error(`Row ${i + 1}: enter qty`); return; }
      if (r.amount === "" || isNaN(parseFloat(r.amount)) || parseFloat(r.amount) < 0) { toast.error(`Row ${i + 1}: enter pay amount`); return; }
    }

    const payload = {
      entry_date: entryDate,
      remarks: remarks.trim() || null,
      items: filled.map((r) => ({ stock_item_id: r.stock_item_id, qty: parseInt(r.qty, 10), amount: parseFloat(r.amount) })),
    };

    setSaving(true);
    try {
      const res = editId
        ? await api.put(`api/stock-ins/${editId}`, payload)
        : await api.post("api/stock-ins", payload);
      if (!res) return;
      toast.success(editId ? "Stock in entry updated" : "Stock in entry saved");
      resetForm();
      fetchEntries();
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to save stock in entry");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (entry) => {
    setEditId(entry.id);
    setEntryDate(dayjs(entry.entry_date).format("YYYY-MM-DD"));
    setRemarks(entry.remarks || "");
    setRows((entry.items || []).map((it) => ({ stock_item_id: it.stock_item_id || "", qty: String(it.qty), amount: String(it.amount) })));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (entry) => {
    if (!await appConfirm(`Delete stock in entry of ${dayjs(entry.entry_date).format("DD-MM-YYYY")} (Rs. ${money(entry.total_amount)})?`)) return;
    try {
      const res = await api.delete(`api/stock-ins/${entry.id}`);
      if (!res) return;
      toast.success("Stock in entry deleted");
      if (editId === entry.id) resetForm();
      fetchEntries();
    } catch (e) {
      console.error(e);
    }
  };

  const panel = (title, right, children) => (
    <Paper elevation={0} sx={{ bgcolor: "#0b1120", border: "1px solid #4D5E69", mb: 2, overflow: "hidden" }}>
      <Box sx={{ bgcolor: "#2C8D8D", py: 0.8, px: 2, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #4D5E69", gap: 1, flexWrap: "wrap" }}>
        <Typography sx={{ color: "#ffffff", fontSize: "14px", fontWeight: 600 }}>{title}</Typography>
        {right}
      </Box>
      <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>{children}</Box>
    </Paper>
  );

  return (
    <ThemeProvider theme={theme}>
      <Box sx={embedded
        ? { width: "100%", color: "#ffffff" }
        : { width: "100%", minHeight: "calc(100vh - 70px)", bgcolor: "#0E1729", py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 2 }, color: "#ffffff" }}>

        {/* ---------- Entry form ---------- */}
        {panel(editId ? `Edit Stock In Entry #${editId}` : "Stock In Entry", null, (
          <>
            <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
              <Box>
                <Typography sx={label}>DATE</Typography>
                <TextField type="date" size="small" value={entryDate} onChange={(e) => e.target.value && setEntryDate(e.target.value)} sx={{ width: 170, ...darkField }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 220 }}>
                <Typography sx={label}>REMARKS (SUPPLIER / BILL NO)</Typography>
                <TextField size="small" fullWidth value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional" sx={darkField} />
              </Box>
            </Box>

            {stockItems.length === 0 && (
              <Typography sx={{ fontSize: "12px", color: "#ff9800", mb: 1 }}>
                No items in Stock Items master. Add items in MASTERS PAGE → STOCK ITEMS first.
              </Typography>
            )}

            <TableContainer sx={{ border: "1px solid #4D5E69", maxWidth: 760 }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: "#131B2E" }}>
                  <TableRow>
                    <TableCell sx={{ ...headCell, width: 50 }}>S.NO</TableCell>
                    <TableCell sx={headCell}>ITEMS</TableCell>
                    <TableCell sx={{ ...headCell, width: 110 }} align="center">QTY</TableCell>
                    <TableCell sx={{ ...headCell, width: 140 }} align="right">PAY AMT</TableCell>
                    <TableCell sx={{ ...headCell, width: 50 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r, idx) => (
                    <TableRow key={idx}>
                      <TableCell sx={{ ...bodyCell, color: "#8faac8" }}>{idx + 1}</TableCell>
                      <TableCell sx={bodyCell}>
                        <TextField
                          select
                          size="small"
                          fullWidth
                          value={r.stock_item_id}
                          onChange={(e) => updateRow(idx, "stock_item_id", e.target.value)}
                          sx={darkField}
                          SelectProps={{ displayEmpty: true }}
                        >
                          <MenuItem value=""><em style={{ color: "#8899bb" }}>Select item</em></MenuItem>
                          {stockItems.map((it) => (
                            <MenuItem key={it.id} value={it.id}>{it.item_name}</MenuItem>
                          ))}
                        </TextField>
                      </TableCell>
                      <TableCell sx={bodyCell}>
                        <TextField
                          type="number"
                          size="small"
                          fullWidth
                          value={r.qty}
                          onChange={(e) => updateRow(idx, "qty", e.target.value.replace(/[^0-9]/g, ""))}
                          inputProps={{ min: 1, step: 1, style: { textAlign: "center" } }}
                          sx={darkField}
                        />
                      </TableCell>
                      <TableCell sx={bodyCell}>
                        <TextField
                          type="number"
                          size="small"
                          fullWidth
                          value={r.amount}
                          onChange={(e) => updateRow(idx, "amount", e.target.value)}
                          inputProps={{ min: 0, step: "0.01", style: { textAlign: "right" } }}
                          sx={darkField}
                        />
                      </TableCell>
                      <TableCell sx={bodyCell} align="center">
                        <IconButton size="small" onClick={() => removeRow(idx)} sx={{ color: "#ff4d4d" }}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell sx={bodyCell} />
                    <TableCell sx={bodyCell}>
                      <Button size="small" startIcon={<AddIcon />} onClick={() => setRows((p) => [...p, emptyRow()])}
                        sx={{ color: "#00d7d7", border: "1px solid #4D5E69", fontSize: "11px", height: 28 }}>
                        Add Row
                      </Button>
                    </TableCell>
                    <TableCell sx={{ ...bodyCell, fontWeight: 700, color: "#ffffff" }} align="center">{totals.qty}</TableCell>
                    <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#0b1120", bgcolor: "#ffeb3b", fontSize: "14px" }} align="right">
                      {money(totals.amount)}
                    </TableCell>
                    <TableCell sx={bodyCell} />
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
              <Button variant="contained" onClick={handleSave} disabled={saving}
                sx={{ bgcolor: "#4caf50", color: "#fff", minWidth: 110, "&:hover": { bgcolor: "#43a047" } }}>
                {saving ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : editId ? "Update" : "Save"}
              </Button>
              <Button onClick={resetForm} sx={{ color: "#D1D3D4", border: "1px solid #4D5E69", minWidth: 110 }}>
                {editId ? "Cancel Edit" : "Clear"}
              </Button>
            </Box>
          </>
        ))}

        {/* ---------- Saved entries ---------- */}
        {panel("Stock In Entries", (
          <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={() => fetchEntries()}
            sx={{ bgcolor: "#1a2236", color: "#00d7d7", border: "1px solid #4D5E69", fontSize: "11px", height: 28, "&:hover": { bgcolor: "#223344" } }}>
            Refresh
          </Button>
        ), (
          <>
            <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2, mb: 1.5, flexWrap: "wrap" }}>
              <Box>
                <Typography sx={label}>MONTH</Typography>
                <TextField type="month" size="small" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} sx={{ width: 180, ...darkField }} />
              </Box>
              <Typography sx={{ fontSize: "12px", color: "#8faac8", pb: 0.8 }}>
                Entries: <b style={{ color: "#fff" }}>{summary.entries}</b> &nbsp;|&nbsp; Total Qty: <b style={{ color: "#fff" }}>{summary.total_qty}</b>
                &nbsp;|&nbsp; Total Pay Amt: <b style={{ color: "#ffeb3b" }}>{money(summary.total_amount)}</b>
              </Typography>
            </Box>

            {itemTotals.length > 0 && (
              <Box sx={{ display: "flex", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                {itemTotals.map((t) => (
                  <Box key={t.name} sx={{ border: "1px solid #2C8D8D", bgcolor: "rgba(44,141,141,0.15)", px: 1.5, py: 0.6, minWidth: 140 }}>
                    <Typography sx={{ fontSize: "11px", color: "#8faac8", fontWeight: 700 }}>{t.name}</Typography>
                    <Typography sx={{ fontSize: "13px", color: "#ffffff" }}>
                      Qty: <b style={{ fontSize: "15px" }}>{t.qty}</b>
                      <span style={{ color: "#8faac8" }}> &nbsp;|&nbsp; </span>
                      <b style={{ color: "#ffeb3b" }}>{money(t.amount)}</b>
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}

            {loading ? (
              <Box display="flex" justifyContent="center" alignItems="center" height={160}>
                <CircularProgress size={28} sx={{ color: "#00d7d7" }} />
              </Box>
            ) : (
              <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69" }}>
                <Table size="small" sx={{ minWidth: 900 }}>
                  <TableHead sx={{ bgcolor: "#131B2E" }}>
                    <TableRow>
                      <TableCell sx={headCell}>S.NO</TableCell>
                      <TableCell sx={headCell}>DATE</TableCell>
                      <TableCell sx={headCell}>ITEMS</TableCell>
                      <TableCell sx={headCell} align="center">QTY</TableCell>
                      <TableCell sx={headCell} align="right">PAY AMT</TableCell>
                      <TableCell sx={headCell} align="center">TOTAL QTY</TableCell>
                      <TableCell sx={headCell} align="right">TOTAL AMT</TableCell>
                      <TableCell sx={headCell}>REMARKS</TableCell>
                      <TableCell sx={headCell}>ENTERED BY</TableCell>
                      <TableCell sx={headCell} align="right">ACTIONS</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {entries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} align="center" sx={{ py: 3, color: "#8faac8", borderBottom: "none" }}>No stock in entries for this month</TableCell>
                      </TableRow>
                    ) : dateGroups.map((g) => (
                      <React.Fragment key={g.date}>
                      {/* date header */}
                      <TableRow sx={{ bgcolor: "#1a2a40" }}>
                        <TableCell colSpan={10} sx={{ ...bodyCell, borderTop: "2px solid #2C8D8D", fontWeight: 800, color: "#00e5ff", fontSize: "13px" }}>
                          {dayjs(g.date).format("DD-MM-YYYY")}
                          <span style={{ color: "#8faac8", fontWeight: 600, fontSize: "11px" }}> &nbsp;({g.list.length} {g.list.length === 1 ? "entry" : "entries"})</span>
                        </TableCell>
                      </TableRow>
                      {g.list.map((e, idx) => (
                      <TableRow key={e.id} hover sx={{ bgcolor: editId === e.id ? "rgba(0,215,215,0.08)" : "transparent" }}>
                        <TableCell sx={{ ...bodyCell, color: "#8faac8" }}>{idx + 1}</TableCell>
                        <TableCell sx={{ ...bodyCell, whiteSpace: "nowrap" }}>{dayjs(e.entry_date).format("DD-MM-YYYY")}</TableCell>
                        <TableCell sx={bodyCell}>
                          {(e.items || []).map((it) => <Box key={it.id} sx={{ fontSize: "12px", fontWeight: 600 }}>{it.item_name}</Box>)}
                        </TableCell>
                        <TableCell sx={bodyCell} align="center">
                          {(e.items || []).map((it) => <Box key={it.id} sx={{ fontSize: "12px" }}>{it.qty}</Box>)}
                        </TableCell>
                        <TableCell sx={bodyCell} align="right">
                          {(e.items || []).map((it) => <Box key={it.id} sx={{ fontSize: "12px" }}>{money(it.amount)}</Box>)}
                        </TableCell>
                        <TableCell sx={{ ...bodyCell, fontWeight: 700 }} align="center">{e.total_qty}</TableCell>
                        <TableCell sx={{ ...bodyCell, fontWeight: 700, color: "#ffeb3b" }} align="right">{money(e.total_amount)}</TableCell>
                        <TableCell sx={{ ...bodyCell, fontSize: "12px", color: "#D1D3D4" }}>{e.remarks || "-"}</TableCell>
                        <TableCell sx={{ ...bodyCell, fontSize: "12px", whiteSpace: "nowrap" }}>
                          {e.user_name || "-"}
                          <Box sx={{ fontSize: "10px", color: "#8faac8" }}>{e.created_at ? dayjs(e.created_at).format("DD-MM-YYYY hh:mm A") : ""}</Box>
                        </TableCell>
                        <TableCell sx={{ ...bodyCell, whiteSpace: "nowrap" }} align="right">
                          {isAdmin ? (
                            <>
                              <Button size="small" sx={{ color: "#4B90FC", minWidth: 0, mr: 1 }} onClick={() => handleEdit(e)}>Edit</Button>
                              <Button size="small" sx={{ color: "#ff4d4d", minWidth: 0 }} onClick={() => handleDelete(e)}>Delete</Button>
                            </>
                          ) : "-"}
                        </TableCell>
                      </TableRow>
                      ))}
                      {/* that date's total, below its entries */}
                      <TableRow sx={{ bgcolor: "#131B2E" }}>
                        <TableCell colSpan={5} sx={{ ...bodyCell, fontWeight: 800, color: "#8faac8", fontSize: "12px" }} align="right">TOTAL ({dayjs(g.date).format("DD-MM-YYYY")})</TableCell>
                        <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#fff" }} align="center">{g.qty}</TableCell>
                        <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#0b1120", bgcolor: "#ffeb3b", fontSize: "13px" }} align="right">{money(g.amount)}</TableCell>
                        <TableCell colSpan={3} sx={bodyCell} />
                      </TableRow>
                      </React.Fragment>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        ))}
      </Box>
    </ThemeProvider>
  );
}
