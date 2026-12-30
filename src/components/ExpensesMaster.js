import { useState, useEffect, useCallback } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, TextField, MenuItem, Checkbox, FormControlLabel,
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

// Links: Hotel Name -> Head -> Sub Head;  Account Name -> Pay Modes (no link to hotel / head)
const TABS = [
  { id: "hotels", label: "Hotel Names" },
  { id: "heads", label: "Head" },
  { id: "sub_heads", label: "Sub Head" },
  { id: "accounts", label: "Account Names" },
  { id: "pay_modes", label: "Pay Modes" },
];

const tabSx = (active) => ({
  minWidth: 160,
  borderRadius: "0px",
  border: "1px solid #4D5E69",
  bgcolor: active ? "#4B90FC" : "#223344",
  color: active ? "#ffffff" : "#8faac8",
  fontSize: "11px",
  fontWeight: "bold",
  py: 0.5,
  "&:hover": { bgcolor: active ? "#3a7ae0" : "#1a2a4a", borderColor: "#4B90FC" },
});

const fieldSx = { minWidth: 200 };
const listOf = (res) => res?.data?.data || res?.data || [];
const same = (a, b) => String(a ?? "") === String(b ?? "");

export default function ExpensesMaster() {
  const [tab, setTab] = useState("hotels");
  const [hotels, setHotels] = useState([]);
  const [payModes, setPayModes] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [heads, setHeads] = useState([]);
  const [subHeads, setSubHeads] = useState([]);
  const [form, setForm] = useState({});
  const [editId, setEditId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [ht, m, a, h, s] = await Promise.all([
        api.get("api/expense-hotels"),
        api.get("api/expense-pay-modes"),
        api.get("api/expense-accounts"),
        api.get("api/expense-heads"),
        api.get("api/expense-sub-heads"),
      ]);
      setHotels(listOf(ht));
      setPayModes(listOf(m));
      setAccounts(listOf(a));
      setHeads(listOf(h));
      setSubHeads(listOf(s));
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const reset = () => { setForm({}); setEditId(null); };
  const switchTab = (t) => { setTab(t); reset(); };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const cfg = {
    hotels: { url: "api/expense-hotels", label: "Hotel" },
    heads: { url: "api/expense-heads", label: "Head" },
    sub_heads: { url: "api/expense-sub-heads", label: "Sub Head" },
    accounts: { url: "api/expense-accounts", label: "Account" },
    pay_modes: { url: "api/expense-pay-modes", label: "Pay Mode" },
  }[tab];

  const payload = () => {
    if (tab === "hotels") {
      if (!form.hotel_name?.trim()) return toast.error("Enter Hotel Name");
      return { hotel_name: form.hotel_name };
    }
    if (tab === "heads") {
      if (!form.expense_hotel_id) return toast.error("Select Hotel Name");
      if (!form.head_name?.trim()) return toast.error("Enter Head Name");
      return { expense_hotel_id: form.expense_hotel_id, head_name: form.head_name };
    }
    if (tab === "sub_heads") {
      if (!form.expense_hotel_id) return toast.error("Select Hotel Name");
      if (!form.expense_head_id) return toast.error("Select Head");
      if (!form.sub_head_name?.trim()) return toast.error("Enter Sub Head Name");
      return { expense_head_id: form.expense_head_id, sub_head_name: form.sub_head_name };
    }
    if (tab === "accounts") {
      if (!form.account_name?.trim()) return toast.error("Enter Account Name");
      if (!form.pay_mode_ids?.length) return toast.error("Select at least one Pay Mode");
      return { account_name: form.account_name, pay_mode_ids: form.pay_mode_ids };
    }
    if (!form.mode_name?.trim()) return toast.error("Enter Pay Mode");
    return { mode_name: form.mode_name };
  };

  const handleSave = async () => {
    const data = payload();
    if (!data || typeof data !== "object") return;
    try {
      if (editId) await api.put(`${cfg.url}/${editId}`, data);
      else await api.post(cfg.url, data);
      reset();
      load();
    } catch (e) {
      console.error(e);
    }
  };

  const handleEdit = (row) => {
    setEditId(row.id);
    if (tab === "hotels") setForm({ hotel_name: row.hotel_name });
    if (tab === "heads") setForm({ expense_hotel_id: row.expense_hotel_id || "", head_name: row.head_name });
    if (tab === "sub_heads") setForm({ expense_hotel_id: row.expense_hotel_id || "", expense_head_id: row.expense_head_id, sub_head_name: row.sub_head_name });
    if (tab === "accounts") setForm({ account_name: row.account_name, pay_mode_ids: row.pay_mode_ids || [] });
    if (tab === "pay_modes") setForm({ mode_name: row.mode_name });
  };

  const handleDelete = async (row) => {
    if (!await appConfirm(`Delete this ${cfg.label}?`)) return;
    try {
      await api.delete(`${cfg.url}/${row.id}`);
      if (editId === row.id) reset();
      load();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleMode = (id) => setForm((f) => {
    const ids = f.pay_mode_ids || [];
    return { ...f, pay_mode_ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] };
  });
  const headsOfHotel = heads.filter((h) => same(h.expense_hotel_id, form.expense_hotel_id));

  const hotelSelect = (onChange) => (
    <TextField select size="small" label="Hotel Name" sx={fieldSx}
      value={form.expense_hotel_id || ""} onChange={(e) => onChange(e.target.value)}>
      {hotels.length === 0 && <MenuItem disabled value="">Create a Hotel first</MenuItem>}
      {hotels.map((h) => <MenuItem key={h.id} value={h.id}>{h.hotel_name}</MenuItem>)}
    </TextField>
  );

  const H = ["Hotel Name", "hotel_name"];
  const columns = {
    hotels: [H],
    heads: [H, ["Head", "head_name"]],
    sub_heads: [H, ["Head", "head_name"], ["Sub Head", "sub_head_name"]],
    accounts: [["Account Name", "account_name"], ["Pay Mode", "pay_mode"]],
    pay_modes: [["Pay Mode", "mode_name"]],
  }[tab];
  const rows = { hotels, heads, sub_heads: subHeads, accounts, pay_modes: payModes }[tab];

  return (
    <Box>
      <Typography variant="h6" sx={{ color: "white", mb: 2 }}>Expenses Master</Typography>

      <Box sx={{ display: "flex", gap: 1.5, mb: 3, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <Button key={t.id} onClick={() => switchTab(t.id)} sx={tabSx(tab === t.id)}>{t.label}</Button>
        ))}
      </Box>

      <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap", mb: 3 }}>
        {tab === "hotels" && (
          <TextField size="small" label="Hotel Name" sx={{ minWidth: 260 }} value={form.hotel_name || ""}
            onChange={(e) => set("hotel_name", e.target.value.toUpperCase())} />
        )}
        {tab === "heads" && (
          <>
            {hotelSelect((v) => set("expense_hotel_id", v))}
            <TextField size="small" label="Head Name" sx={fieldSx} value={form.head_name || ""}
              onChange={(e) => set("head_name", e.target.value.toUpperCase())} />
          </>
        )}
        {tab === "sub_heads" && (
          <>
            {hotelSelect((v) => setForm((f) => ({ ...f, expense_hotel_id: v, expense_head_id: "" })))}
            <TextField select size="small" label="Head" sx={fieldSx} value={form.expense_head_id || ""}
              onChange={(e) => set("expense_head_id", e.target.value)} disabled={!form.expense_hotel_id}>
              {headsOfHotel.length === 0 && <MenuItem disabled value="">No Head for this Hotel</MenuItem>}
              {headsOfHotel.map((h) => <MenuItem key={h.id} value={h.id}>{h.head_name}</MenuItem>)}
            </TextField>
            <TextField size="small" label="Sub Head Name" sx={fieldSx} value={form.sub_head_name || ""}
              onChange={(e) => set("sub_head_name", e.target.value.toUpperCase())} />
          </>
        )}
        {tab === "accounts" && (
          <>
            <TextField size="small" label="Account Name" sx={fieldSx} value={form.account_name || ""}
              onChange={(e) => set("account_name", e.target.value.toUpperCase())} />
            <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", border: "1px solid #4D5E69", bgcolor: "#223344", px: 1.5, minHeight: 40 }}>
              <Typography sx={{ color: "#8faac8", fontSize: 13, mr: 1.5 }}>Pay Modes:</Typography>
              {payModes.length === 0 && <Typography sx={{ color: "#8faac8", fontSize: 13 }}>Create Pay Modes first</Typography>}
              {payModes.map((m) => (
                <FormControlLabel key={m.id} sx={{ color: "#fff", mr: 2 }}
                  label={<Typography sx={{ fontSize: 13, fontWeight: "bold" }}>{m.mode_name}</Typography>}
                  control={<Checkbox size="small" checked={(form.pay_mode_ids || []).includes(m.id)}
                    onChange={() => toggleMode(m.id)} sx={{ color: "#8faac8", "&.Mui-checked": { color: "#4B90FC" } }} />} />
              ))}
            </Box>
          </>
        )}
        {tab === "pay_modes" && (
          <TextField size="small" label="Pay Mode" sx={fieldSx} value={form.mode_name || ""}
            onChange={(e) => set("mode_name", e.target.value.toUpperCase())} />
        )}
        <Button variant="contained" onClick={handleSave} sx={{ borderRadius: 0, px: 4 }}>
          {editId ? "Update" : "Save"}
        </Button>
        {editId && (
          <Button variant="outlined" onClick={reset} sx={{ borderRadius: 0, color: "#8faac8", borderColor: "#4D5E69" }}>
            Cancel
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>S.No</TableCell>
              {columns.map(([h]) => <TableCell key={h}>{h}</TableCell>)}
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length > 0 ? rows.map((row, i) => (
              <TableRow key={row.id} sx={editId === row.id ? { bgcolor: "rgba(75,144,252,0.15)" } : undefined}>
                <TableCell>{i + 1}</TableCell>
                {columns.map(([h, k]) => <TableCell key={h}>{row[k] || "-"}</TableCell>)}
                <TableCell align="right">
                  <Button size="small" sx={{ color: "#4B90FC", mr: 1 }} onClick={() => handleEdit(row)}>Edit</Button>
                  <Button size="small" sx={{ color: "#ff4d4d" }} onClick={() => handleDelete(row)}>Delete</Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={columns.length + 2} align="center" sx={{ py: 3, color: "#8faac8 !important" }}>
                  No {cfg.label} Found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
