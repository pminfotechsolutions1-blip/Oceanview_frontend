import React, { useState, useEffect } from "react";
import {
  Box, Typography, Button, TextField, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import dayjs from "dayjs";
import API from "../../API/API";
import { toast } from "react-toastify";
import { darkField, headCell, bodyCell, fieldLabel, smallBtn, money, today, LOW_STOCK, downloadCsv } from "./stockShared";

const api = new API();

const balanceColor = (b) => (b <= 0 ? "#ff4d4d" : b <= LOW_STOCK ? "#ff9800" : "#4caf50");

export default function StockBalance() {
  // period = one month (MONTH-YEAR selection): 1st to last day of that month
  const [month, setMonth] = useState(today().slice(0, 7));
  const fromDate = `${month}-01`;
  const toDate = dayjs(fromDate).endOf("month").format("YYYY-MM-DD");
  const monthLabel = dayjs(fromDate).format("MMM YYYY").toUpperCase();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async (f = fromDate, t = toDate) => {
    setLoading(true);
    try {
      const res = await api.get("api/stock-balance", { from_date: f, to_date: t });
      setRows(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load stock balance");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(fromDate, toDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const sum = (k) => rows.reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);

  const exportCsv = () => {
    if (!rows.length) return toast.info("No rows to export");
    downloadCsv(`stock-balance-${month}.csv`,
      ["Item", "Price", "Total In", "Total Sold", "Balance", `In (${monthLabel})`, `Sold (${monthLabel})`, `Sale Amt (${monthLabel})`],
      rows.map((r) => [r.item_name, money(r.price), r.total_in, r.total_sold, r.balance, r.period_in, r.period_sold, money(r.period_sale_amount)]));
  };

  return (
    <Box>
      {/* Item balance cards */}
      <Typography sx={{ fontSize: "12px", color: "#8faac8", fontWeight: 700, mb: 1 }}>PRESENT STOCK</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(auto-fill, minmax(190px, 1fr))" }, gap: 1.5, mb: 3 }}>
        {rows.map((r) => (
          <Box key={r.stock_item_id} sx={{ border: `1px solid ${balanceColor(r.balance)}`, bgcolor: "#111C31", p: 1.5 }}>
            <Typography sx={{ fontSize: "12px", color: "#8faac8", fontWeight: 700 }}>{r.item_name}</Typography>
            <Typography sx={{ fontSize: "30px", fontWeight: 800, color: balanceColor(r.balance), lineHeight: 1.2 }}>{r.balance}</Typography>
            <Typography sx={{ fontSize: "11px", color: "#D1D3D4" }}>
              In {r.total_in} &nbsp;·&nbsp; Sold {r.total_sold}
            </Typography>
            {r.balance <= LOW_STOCK && (
              <Typography sx={{ fontSize: "10px", fontWeight: 700, color: balanceColor(r.balance), mt: 0.3 }}>
                {r.balance <= 0 ? "OUT OF STOCK" : "LOW STOCK"}
              </Typography>
            )}
          </Box>
        ))}
        {!loading && rows.length === 0 && (
          <Typography sx={{ fontSize: "12px", color: "#ff9800" }}>No items. Add items in MASTERS PAGE → STOCK ITEMS.</Typography>
        )}
      </Box>

      {/* Period filter */}
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2, mb: 1.5, flexWrap: "wrap" }}>
        <Box>
          <Typography sx={fieldLabel}>MONTH</Typography>
          <TextField type="month" size="small" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} sx={{ width: 180, ...darkField }} />
        </Box>
        <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
          <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={() => fetchData()} sx={smallBtn}>Refresh</Button>
          <Button size="small" startIcon={<FileDownloadIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={exportCsv} sx={smallBtn}>Export</Button>
        </Box>
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" height={160}><CircularProgress size={28} sx={{ color: "#00d7d7" }} /></Box>
      ) : (
        <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69" }}>
          <Table size="small" sx={{ minWidth: 860 }}>
            <TableHead sx={{ bgcolor: "#131B2E" }}>
              <TableRow>
                <TableCell sx={headCell}>S.NO</TableCell>
                <TableCell sx={headCell}>ITEM</TableCell>
                <TableCell sx={headCell} align="right">PRICE</TableCell>
                <TableCell sx={{ ...headCell, color: "#4caf50" }} align="center">IN ({monthLabel})</TableCell>
                <TableCell sx={{ ...headCell, color: "#ff9800" }} align="center">SOLD ({monthLabel})</TableCell>
                <TableCell sx={headCell} align="right">SALE AMT ({monthLabel})</TableCell>
                <TableCell sx={headCell} align="center">TOTAL IN</TableCell>
                <TableCell sx={headCell} align="center">TOTAL SOLD</TableCell>
                <TableCell sx={{ ...headCell, color: "#ffffff" }} align="center">BALANCE STOCK</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={r.stock_item_id} hover>
                  <TableCell sx={{ ...bodyCell, color: "#8faac8" }}>{i + 1}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 700 }}>{r.item_name}</TableCell>
                  <TableCell sx={bodyCell} align="right">{money(r.price)}</TableCell>
                  <TableCell sx={{ ...bodyCell, color: "#4caf50", fontWeight: 600 }} align="center">{r.period_in}</TableCell>
                  <TableCell sx={{ ...bodyCell, color: "#ff9800", fontWeight: 600 }} align="center">{r.period_sold}</TableCell>
                  <TableCell sx={{ ...bodyCell, color: "#ffeb3b" }} align="right">{money(r.period_sale_amount)}</TableCell>
                  <TableCell sx={bodyCell} align="center">{r.total_in}</TableCell>
                  <TableCell sx={bodyCell} align="center">{r.total_sold}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800, fontSize: "15px", color: balanceColor(r.balance) }} align="center">{r.balance}</TableCell>
                </TableRow>
              ))}
              {rows.length > 0 && (
                <TableRow sx={{ bgcolor: "#131B2E" }}>
                  <TableCell sx={bodyCell} />
                  <TableCell sx={{ ...bodyCell, fontWeight: 800 }}>TOTAL</TableCell>
                  <TableCell sx={bodyCell} />
                  <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#4caf50" }} align="center">{sum("period_in")}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#ff9800" }} align="center">{sum("period_sold")}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800, color: "#0b1120", bgcolor: "#ffeb3b" }} align="right">{money(sum("period_sale_amount"))}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800 }} align="center">{sum("total_in")}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800 }} align="center">{sum("total_sold")}</TableCell>
                  <TableCell sx={{ ...bodyCell, fontWeight: 800, fontSize: "15px" }} align="center">{sum("balance")}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
