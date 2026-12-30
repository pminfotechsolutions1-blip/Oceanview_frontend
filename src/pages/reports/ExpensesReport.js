import React, { useState, useEffect, useCallback } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, MenuItem, Dialog, IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";
import { BASE_URL } from "../../API/Constants";
import DateRangeButtons from "../../components/DateRangeButtons";

const api = new API();
const listOf = (res) => res?.data?.data || res?.data || [];
const money = (v) => parseFloat(v || 0).toFixed(2);
const imageUrl = (path) => (path ? `${BASE_URL}storage/${path}` : "");

const darkInputStyle = {
  bgcolor: "transparent",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "28px",
  "& .MuiInputBase-root": { height: "28px", color: "#fff", fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSvgIcon-root": { color: "#fff" },
  "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" },
};
const menuProps = { MenuProps: { PaperProps: { sx: { bgcolor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", "& .MuiMenuItem-root": { fontSize: "12px" }, "& .Mui-selected": { bgcolor: "#4B90FC !important" } } } } };

const tableHeaderStyle = {
  bgcolor: "#0b1120", color: "#00d7d7", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 2,
};
const tableCellStyle = {
  fontSize: "11px", py: 0.5, px: 1, border: "1px solid #1c2b4d", textAlign: "center",
  fontWeight: "500", color: "#fff", whiteSpace: "nowrap",
};

const ACCOUNT_COLORS = ["#7cc4ff", "#ff9f43", "#b388ff", "#6EFF8D"];
const headerRow = { display: "flex", flexWrap: "wrap", columnGap: 2, rowGap: 1, alignItems: "center" };

const COLUMNS = ["S.No", "Exp Date", "Hotel Name", "Account Name", "Mode", "Head Name", "Sub Head Name", "Exp Amount", "Remarks", "User Name", "Entry Date / Time", "Image", "Vocher No"];

// room number first, then the remarks
const remarksOf = (row) => [row.room_no && `ROOM ${row.room_no}`, row.remarks].filter(Boolean).join(" - ");

export default function ExpensesReport() {
  const navigate = useNavigate();
  const [hotels, setHotels] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [payModes, setPayModes] = useState([]);
  const [heads, setHeads] = useState([]);
  const [subHeads, setSubHeads] = useState([]);

  const [hotelId, setHotelId] = useState("");
  const [startDate, setStartDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [endDate, setEndDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [accountId, setAccountId] = useState("");
  const [mode, setMode] = useState("");
  const [headId, setHeadId] = useState("");
  const [subHeadId, setSubHeadId] = useState("");

  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [moneyLeft, setMoneyLeft] = useState({}); // { ACCOUNT: { MODE: total amount } }, same as the Expenses Entry Page
  const [selectedRow, setSelectedRow] = useState(null);
  const [viewImage, setViewImage] = useState("");

  useEffect(() => {
    Promise.all([
      api.get("api/expense-hotels", null, true),
      api.get("api/expense-accounts", null, true),
      api.get("api/expense-pay-modes", null, true),
      api.get("api/expense-heads", null, true),
      api.get("api/expense-sub-heads", null, true),
    ]).then(([h, a, m, hd, s]) => {
      setHeads(listOf(hd));
      setSubHeads(listOf(s));
      setHotels(listOf(h));
      setAccounts(listOf(a));
      setPayModes(listOf(m));
    }).catch((e) => console.error(e));
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const q = new URLSearchParams({ from: startDate, to: endDate });
      if (hotelId) q.append("hotel_id", hotelId);
      if (accountId) q.append("account_id", accountId);
      if (mode) q.append("pay_mode", mode);
      if (headId) q.append("head_id", headId);
      if (subHeadId) q.append("sub_head_id", subHeadId);
      const res = await api.get(`api/expenses?${q.toString()}`, null, true);
      setData(res?.data?.data || []);
      setTotal(res?.data?.total || 0);
      setSelectedRow(null);
    } catch (e) {
      console.error(e);
      setData([]);
      setTotal(0);
    }
  }, [startDate, endDate, hotelId, accountId, mode, headId, subHeadId]);

  // filters apply at once; REFRESH reloads with the same filters
  useEffect(() => { fetchData(); }, [fetchData]);

  // total amount of every account / mode up to the end date (read again with each reload of the list)
  useEffect(() => {
    let alive = true;
    api.get(`api/expenses/balances?date=${endDate}`, null, true)
      .then((res) => { if (alive) setMoneyLeft(res?.data?.accounts || {}); })
      .catch(() => { if (alive) setMoneyLeft({}); });
    return () => { alive = false; };
  }, [endDate, data]);

  const same = (a, b) => String(a ?? "") === String(b ?? "");
  // Hotel -> Head -> Sub Head; Account -> Mode (separate)
  const headOptions = heads.filter((h) => !hotelId || same(h.expense_hotel_id, hotelId));
  const subHeadOptions = subHeads.filter((s) => (headId ? same(s.expense_head_id, headId) : (!hotelId || same(s.expense_hotel_id, hotelId))));
  // same name in two places: show where it belongs
  const headLabel = (h) => (headOptions.filter((x) => x.head_name === h.head_name).length > 1 ? `${h.head_name} (${h.hotel_name})` : h.head_name);
  const subLabel = (s) => (subHeadOptions.filter((x) => x.sub_head_name === s.sub_head_name).length > 1 ? `${s.sub_head_name} (${s.head_name})` : s.sub_head_name);
  const account = accounts.find((a) => String(a.id) === String(accountId));
  const modeList = account?.pay_mode
    ? account.pay_mode.split(",").map((m) => m.trim()).filter(Boolean)
    : payModes.map((m) => m.mode_name);
  // boxes: each account with its own modes (Masters), plus any old account / mode found in the listed expenses
  const accountBoxes = (() => {
    const groups = new Map([...accounts].sort((a, b) => a.id - b.id).map((a) => [a.account_name, new Map((a.pay_mode || "").split(",").map((m) => m.trim()).filter(Boolean).map((m) => [m, 0]))]));
    data.forEach((r) => {
      const name = r.account_name || "-";
      if (!groups.has(name)) groups.set(name, new Map());
      const modes = groups.get(name);
      modes.set(r.pay_mode || "-", (modes.get(r.pay_mode || "-") || 0) + (parseFloat(r.amount) || 0));
    });
    return [...groups].map(([name, modes]) => ({ name, modes: [...modes] }));
  })();

  const filterSelect = (label, value, onChange, options, width = 160, labelWidth) => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Typography sx={{ color: "#8faac8", fontSize: "12px", width: labelWidth, whiteSpace: "nowrap" }}>{label}</Typography>
      <TextField select size="small" value={value} onChange={(e) => onChange(e.target.value)}
        SelectProps={{ displayEmpty: true, ...menuProps }} sx={{ ...darkInputStyle, width: `${width}px` }}>
        <MenuItem value="">ALL</MenuItem>
        {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      </TextField>
    </Box>
  );
  const dateField = (label, value, onChange) => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>{label}</Typography>
      <TextField type="date" size="small" value={value} onChange={(e) => onChange(e.target.value)} sx={{ ...darkInputStyle, width: "130px" }} />
    </Box>
  );

  return (
    <Box sx={{ width: "100%", height: "100%", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      {/* Header Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Expenses Report
          </Typography>
        </Box>
      </Box>

      {/* Filters: Hotel, dates and the account boxes / Head, Sub Head, Account, Mode and the buttons */}
      <Box sx={{ bgcolor: "#111C31", px: 1.5, py: 1, display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={headerRow}>
          {filterSelect("Hotel Name:", hotelId, (v) => { setHotelId(v); setHeadId(""); setSubHeadId(""); },
            hotels.map((h) => ({ value: h.id, label: h.hotel_name })), 170, 68)}
          {dateField("Select Start Date:", startDate, setStartDate)}
          {dateField("Select End Date:", endDate, setEndDate)}
          <DateRangeButtons from={startDate} to={endDate} onChange={(f, t) => { setStartDate(f); setEndDate(t); }} />
          <Box sx={{ flex: "1 1 480px", display: "flex", columnGap: 1, rowGap: 0.5, flexWrap: "wrap", alignItems: "flex-end" }}>
            {accountBoxes.map((a, i) => (
              <Box key={a.name}>
                <Typography sx={{ color: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length], fontSize: "11px", fontWeight: "bold", textAlign: "center", lineHeight: 1.3 }}>{a.name}</Typography>
                <Box sx={{ display: "flex", gap: 1 }}>
                  {a.modes.map(([m, amount]) => (
                    <Box key={m} sx={{ border: "1px solid #1c2b4d", bgcolor: "#0b1120", px: 1, py: 0.4, textAlign: "center", minWidth: 84, boxSizing: "border-box" }}>
                      {moneyLeft[a.name]?.[m] != null && (
                        <Typography title="Total amount" sx={{ color: moneyLeft[a.name][m] < 0 ? "#ff6b6b" : "#ff9f43", fontSize: "11px", fontWeight: "bold", lineHeight: 1.4, whiteSpace: "nowrap" }}>
                          {Number(moneyLeft[a.name][m]).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                        </Typography>
                      )}
                      <Typography sx={{ color: "#8faac8", fontSize: "9px", fontWeight: "bold" }}>{m}</Typography>
                      <Typography sx={{ color: "#fff", fontSize: "11px", fontWeight: "bold" }}>{money(amount)}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
            <Box sx={{ border: "1px solid #ffd700", bgcolor: "rgba(255,215,0,0.06)", px: 1, py: 0.4, textAlign: "center", minWidth: 100, boxSizing: "border-box" }}>
              <Typography sx={{ color: "#ffd700", fontSize: "9px", fontWeight: "bold" }}>TOTAL ({data.length})</Typography>
              <Typography sx={{ color: "#ffd700", fontSize: "11px", fontWeight: "bold" }}>{money(total)}</Typography>
            </Box>
          </Box>
        </Box>

        <Box sx={headerRow}>
          {filterSelect("Head Name:", headId, (v) => { setHeadId(v); setSubHeadId(""); },
            headOptions.map((h) => ({ value: h.id, label: headLabel(h) })), 170, 68)}
          {filterSelect("Sub Head Name:", subHeadId, setSubHeadId,
            subHeadOptions.map((s) => ({ value: s.id, label: subLabel(s) })), 170)}
          {filterSelect("Account Name:", accountId, (v) => { setAccountId(v); setMode(""); },
            accounts.map((a) => ({ value: a.id, label: a.account_name })), 170)}
          {filterSelect("Mode:", mode, setMode, modeList.map((m) => ({ value: m, label: m })), 120)}
          <Button variant="contained" onClick={fetchData}
            sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "24px", minWidth: "60px" }}>
            REFRESH
          </Button>
          <Button variant="contained" onClick={() => navigate("/room-master")}
            sx={{ bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "24px", minWidth: "60px" }}>
            CLOSE
          </Button>
        </Box>
      </Box>

      {/* Table Section */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31", mt: 1 }}>
        <TableContainer sx={{
          maxHeight: "calc(100vh - 250px)",
          "&::-webkit-scrollbar": { height: "8px", width: "8px" },
          "&::-webkit-scrollbar-track": { bgcolor: "#0e1729" },
          "&::-webkit-scrollbar-thumb": { bgcolor: "#3a4a6b", borderRadius: "4px" },
          overflowX: "auto",
        }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                {COLUMNS.map((c) => <TableCell key={c} sx={tableHeaderStyle}>{c}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((row, index) => (
                <TableRow
                  key={row.id}
                  hover
                  onClick={() => setSelectedRow(index)}
                  sx={{
                    "& td": { transition: "background 0.25s ease" },
                    "&:hover td": { bgcolor: "rgba(255, 0, 0, 0.15)" },
                    ...(selectedRow === index ? {
                      "& td": { bgcolor: "#FF4D4D !important", color: "#FFFFFF !important", fontWeight: "bold" },
                      "& td:last-child": { bgcolor: "#FF3333 !important" },
                    } : {}),
                    cursor: "pointer",
                  }}
                >
                  <TableCell sx={tableCellStyle}>{index + 1}</TableCell>
                  <TableCell sx={tableCellStyle}>{row.expense_date ? dayjs(row.expense_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.hotel_name || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", color: "#00E5FF", fontWeight: "bold" }}>{row.account_name || "-"}</TableCell>
                  <TableCell sx={tableCellStyle}>{row.pay_mode || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", fontWeight: "bold" }}>{row.head_name || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.sub_head_name || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: "#FF6B6B", fontWeight: "bold" }}>₹{money(row.amount)}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis" }} title={remarksOf(row)}>{remarksOf(row) || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, color: "#00E5FF" }}>{row.user_name || "-"}</TableCell>
                  <TableCell sx={tableCellStyle}>{row.created_at ? dayjs(row.created_at).format("DD-MM-YYYY hh:mm A") : "-"}</TableCell>
                  <TableCell sx={tableCellStyle}>
                    {!row.image ? "-" : /\.pdf$/i.test(row.image) ? (
                      <a href={imageUrl(row.image)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: "#ff6b6b", fontWeight: "bold" }}>PDF</a>
                    ) : (
                      <Box component="img" src={imageUrl(row.image)} alt="bill"
                        onClick={(e) => { e.stopPropagation(); setViewImage(imageUrl(row.image)); }}
                        sx={{ width: 26, height: 26, objectFit: "cover", border: "1px solid #3a4a6b", cursor: "zoom-in", verticalAlign: "middle" }} />
                    )}
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, color: "#ffd700", fontWeight: "bold" }}>{row.voucher_no || "-"}</TableCell>
                </TableRow>
              ))}
              {data.length > 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ ...tableCellStyle, textAlign: "right", color: "#ffd700", fontWeight: "bold", bgcolor: "#0b1120" }}>TOTAL</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: "#ffd700", fontWeight: "bold", bgcolor: "#0b1120" }}>₹{money(total)}</TableCell>
                  <TableCell colSpan={5} sx={{ ...tableCellStyle, bgcolor: "#0b1120" }} />
                </TableRow>
              )}
              {data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMNS.length} align="center" sx={{ py: 3, color: "#8faac8" }}>
                    No expenses found for the selected filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Dialog open={!!viewImage} onClose={() => setViewImage("")} maxWidth="lg"
        PaperProps={{ sx: { bgcolor: "#0b1120", border: "1px solid #4D5E69", borderRadius: 0, m: 1 } }}>
        <Box sx={{ display: "flex", justifyContent: "flex-end", bgcolor: "#17a2b8" }}>
          <IconButton size="small" onClick={() => setViewImage("")} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
        </Box>
        {viewImage && <Box component="img" src={viewImage} alt="bill" sx={{ display: "block", maxWidth: "90vw", maxHeight: "85vh", objectFit: "contain" }} />}
      </Dialog>
    </Box>
  );
}
