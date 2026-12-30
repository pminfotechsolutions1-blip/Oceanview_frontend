import React, { useState, useEffect, useMemo } from "react";
import {
  Box, Typography, Button, TextField, MenuItem, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../../API/API";
import { darkField, fieldLabel, smallBtn, fmtDateTime } from "../stock/stockShared";
import { glassBtn } from "../../components/common/formTheme";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

const cell = { py: 0.6, px: 1, fontSize: "12px", color: "#e0e6f0", borderBottom: "1px solid #1d2a3a", whiteSpace: "nowrap" };
const head = { ...cell, fontWeight: 700, color: "#8faac8", fontSize: "11px", borderBottom: "1px solid #4D5E69", bgcolor: "#131B2E" };
const returnBtn = { ...glassBtn("#00be0d", "24px"), fontSize: "11px", minWidth: "64px", mb: 0 };
const pendingBtn = { ...glassBtn("#ff9800", "24px"), fontSize: "11px", minWidth: "64px", mb: 0 };
const deleteBtn = { ...glassBtn("#ff0000", "24px"), fontSize: "11px", minWidth: "64px", mb: 0 };
const isOut = (r) => String(r.check_in_status || "").toUpperCase().includes("OUT");

/** Room items (ALL OUT, IRON BOX ...) given to rooms: pending (not returned) by default, or returned / all. */
export default function PendingRoomItemsReport() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stock, setStock] = useState([]);

  const fetchData = async () => {
    setLoading(true);
    api.get("api/room-items").then((res) => setStock(Array.isArray(res?.data?.data) ? res.data.data : [])).catch(() => { });
    try {
      const res = await api.get("api/room-item-issues", status === "all" ? {} : { status });
      setRows(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load room items");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const shown = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return rows;
    return rows.filter((r) => [r.room_number, r.guest_name, r.item_name, r.guest_phone_no].some((v) => String(v || "").toUpperCase().includes(q)));
  }, [rows, search]);


  const markReturned = async (r) => {
    if (!await appConfirm(`Mark ${r.item_name} of Room ${r.room_number} as returned?`)) return;
    try {
      const res = await api.put(`api/room-item-issues/${r.id}/return`, {});
      if (!res) return;
      toast.success(`${r.item_name} returned`);
      fetchData();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    }
  };

  const isAdmin = (localStorage.getItem("role") || "").toLowerCase() !== "user";
  const isSuperAdmin = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "") === "superadmin";
  // a wrong entry: super admin only
  const removeEntry = async (r) => {
    if (!await appConfirm(`Delete ${r.item_name} entry of Room ${r.room_number}? This cannot be undone.`)) return;
    try {
      const res = await api.delete(`api/room-item-issues/${r.id}`);
      if (!res) return;
      toast.success("Entry deleted");
      fetchData();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    }
  };
  const markPending = async (r) => {
    if (!await appConfirm(`Keep ${r.item_name} of Room ${r.room_number} as PENDING?`)) return;
    try {
      const res = await api.put(`api/room-item-issues/${r.id}/pending`, {});
      if (!res) return;
      toast.success(`${r.item_name} kept pending`);
      fetchData();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    }
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, bgcolor: "#0E1729", minHeight: "100%", color: "#fff", boxSizing: "border-box" }}>
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}>
        <Typography sx={{ fontSize: "16px", fontWeight: 700, whiteSpace: "nowrap", pb: 0.6, mr: 3 }}>Room Items Report</Typography>
        <Box>
          <Typography sx={fieldLabel}>STATUS</Typography>
          <TextField select size="small" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ width: 150, ...darkField }}>
            <MenuItem value="pending">PENDING</MenuItem>
            <MenuItem value="returned">RETURNED</MenuItem>
            <MenuItem value="all">ALL</MenuItem>
          </TextField>
        </Box>
        <Box>
          <Typography sx={fieldLabel}>SEARCH</Typography>
          <TextField size="small" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Room / Guest / Item" sx={{ width: 220, ...darkField }} />
        </Box>
        <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
          <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={fetchData} sx={smallBtn}>Refresh</Button>
          <Button size="small" onClick={() => navigate(-1)} sx={{ ...smallBtn, color: "#fff", bgcolor: "#cc0000", borderColor: "#cc0000", "&:hover": { bgcolor: "#b30000" } }}>Close</Button>
        </Box>
      </Box>

      {/* every item: Total | With Rooms (given, not returned) | Available */}
      {stock.length > 0 && (
        <Box sx={{ display: "flex", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}>
          {stock.map((it) => (
            <Box key={it.id} sx={{ border: "1px solid #4D5E69", bgcolor: "#0b1120", minWidth: 320 }}>
              <Box sx={{ px: 1.5, py: 0.5, bgcolor: "#131B2E", borderBottom: "1px solid #4D5E69", fontSize: "12px", fontWeight: 800, color: "#fff" }}>{it.item_name}</Box>
              <Box sx={{ display: "flex" }}>
                {[["TOTAL", it.total_qty ?? 0, "#fff"], ["WITH ROOMS", it.out_qty ?? 0, "#FFAE5F"], ["ADMIN PENDING", it.pending_qty ?? 0, "#ff6b6b"], ["AVAILABLE", Math.max(0, it.available ?? 0), (it.available ?? 0) > 0 ? "#4caf50" : "#ff6b6b"]].map(([label, v, color], i) => (
                  <Box key={label} sx={{ flex: 1, textAlign: "center", py: 0.6, borderLeft: i ? "1px solid #1d2a3a" : "none" }}>
                    <Typography sx={{ fontSize: "10px", color: "#8faac8", fontWeight: 700 }}>{label}</Typography>
                    <Typography sx={{ fontSize: "16px", fontWeight: 800, color }}>{v}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" height={160}><CircularProgress size={28} sx={{ color: "#00d7d7" }} /></Box>
      ) : (
        <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69", bgcolor: "#0b1120" }}>
          <Table size="small" sx={{ minWidth: 980 }}>
            <TableHead>
              <TableRow>
                {["S.NO", "ROOM", "GUEST", "PHONE", "ITEM", "QTY", "GIVEN ON", "GIVEN BY", "STAY", "STATUS", ""].map((h, i) => (
                  <TableCell key={h || i} sx={{ ...head, textAlign: i === 5 ? "center" : "left" }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.length === 0 && (
                <TableRow><TableCell colSpan={11} sx={{ ...cell, textAlign: "center", color: "#8899bb", py: 3 }}>No items</TableCell></TableRow>
              )}
              {shown.map((r, i) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={cell}>{i + 1}</TableCell>
                  <TableCell sx={{ ...cell, fontWeight: 700, color: "#00d7d7" }}>{r.room_number || "-"}</TableCell>
                  <TableCell sx={cell}>{r.guest_name || "-"}</TableCell>
                  <TableCell sx={cell}>{r.guest_phone_no || "-"}</TableCell>
                  <TableCell sx={{ ...cell, fontWeight: 700, color: "#fff" }}>
                    {r.item_name}
                    {r.remarks && <div style={{ color: "#8faac8", fontSize: "11px", fontWeight: 500 }}>{r.remarks}</div>}
                  </TableCell>
                  <TableCell sx={{ ...cell, textAlign: "center", fontWeight: 700 }}>{r.qty}</TableCell>
                  <TableCell sx={cell}>{fmtDateTime(r.created_at)}</TableCell>
                  <TableCell sx={cell}>{r.issued_by || "-"}</TableCell>
                  <TableCell sx={{ ...cell, fontWeight: 700, color: isOut(r) ? "#ff6b6b" : "#4caf50" }}>{isOut(r) ? "CHECKED OUT" : "IN HOUSE"}</TableCell>
                  <TableCell sx={{ ...cell, fontWeight: 700, color: r.returned_at ? "#4caf50" : r.pending_at ? "#ffb74d" : "#ff6b6b" }}>
                    {r.returned_at ? "RETURNED" : r.pending_at ? `PENDING BY ${r.pending_role || ""} ${r.pending_by || ""}` : "PENDING"}
                    {r.returned_at && <div style={{ color: "#8faac8", fontSize: "10.5px", fontWeight: 500 }}>{fmtDateTime(r.returned_at)} {r.returned_by || ""}</div>}
                    {!r.returned_at && r.pending_at && (
                      <div style={{ color: "#8faac8", fontSize: "10.5px", fontWeight: 500 }}>{fmtDateTime(r.pending_at)}{r.pending_shift_user ? ` · Shift: ${r.pending_shift_user}` : ""}</div>
                    )}
                  </TableCell>
                  <TableCell sx={cell}>
                    <Box sx={{ display: "flex", gap: 0.8 }}>
                      {isSuperAdmin && <Button size="small" onClick={() => removeEntry(r)} sx={deleteBtn}>Delete</Button>}
                      {!r.returned_at && <Button size="small" onClick={() => markReturned(r)} sx={returnBtn}>Return</Button>}
                      {/* admin: keep it pending (name, time and shift user saved) */}
                      {isAdmin && !r.returned_at && !r.pending_at && <Button size="small" onClick={() => markPending(r)} sx={pendingBtn}>Pending</Button>}
                    </Box>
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
