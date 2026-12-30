import React, { useState, useEffect } from "react";
import {
  Box, Typography, Button, TextField, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { darkField, fieldLabel, smallBtn, money, downloadCsv } from "../stock/stockShared";

const api = new API();

const cell = { py: 0.6, px: 1, fontSize: "12px", color: "#e0e6f0", borderBottom: "1px solid #1d2a3a", whiteSpace: "nowrap" };
const head = { ...cell, fontWeight: 700, color: "#8faac8", fontSize: "11px", borderBottom: "1px solid #4D5E69" };
const group = { ...head, textAlign: "center", fontSize: "13px", color: "#ffffff", bgcolor: "#1a2a40" };
// thick divider between the column groups
const divider = { borderLeft: "3px solid #2C8D8D" };
const amt = { ...cell, textAlign: "right", color: "#ff5252", fontWeight: 700 };
const num = { ...cell, textAlign: "center" };
const right = { ...cell, textAlign: "right" };
const blank = (v) => (parseFloat(v) ? money(v) : "");
const totQty = { ...num, fontWeight: 800, bgcolor: "#1b7a2e" };
const totAmt = { ...amt, color: "#0b1120", bgcolor: "#ffeb3b" };
const totRight = { ...right, fontWeight: 800 };
const viewBtn = { fontSize: "12px", fontWeight: 700, height: 32, px: 2, color: "#8faac8", border: "1px solid #4D5E69", borderRadius: 0, bgcolor: "#1a2236", "&:hover": { bgcolor: "#223344" } };

/**
 * Beverages Stock-Sales-Balance Report of a month up to a date: In Stock (opening + stock in of the month),
 * Month Sales, Today Sales (the selected date) and Stock Balance, per item.
 */
export default function BeveragesReport({ embedded = false }) {
  const todayStr = dayjs().format("YYYY-MM-DD");
  const monthStart = dayjs().startOf("month").format("YYYY-MM-DD");
  // period: In Stock = balance before FROM + stock in of the period, Sales = FROM..TO
  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(todayStr);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const view = fromDate === todayStr && toDate === todayStr ? "TODAY" : fromDate === monthStart && toDate === todayStr ? "MONTH" : "";
  const setPeriod = (f, t) => { setFromDate(f); setToDate(t); };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get("api/stock-report", { from_date: fromDate, to_date: toDate });
      setRows(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load beverages report");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  const salesTitle = view === "TODAY" ? `Today Sales (${dayjs(toDate).format("DD-MM-YYYY")})`
    : view === "MONTH" ? `Month Sales (${dayjs(fromDate).format("MMM YYYY")})`
      : fromDate === toDate ? `Sales (${dayjs(fromDate).format("DD-MM-YYYY")})`
        : `Sales (${dayjs(fromDate).format("DD-MM-YYYY")} to ${dayjs(toDate).format("DD-MM-YYYY")})`;

  const sum = (fn) => rows.reduce((a, r) => a + (parseFloat(fn(r)) || 0), 0);

  const exportCsv = () => {
    if (!rows.length) return toast.info("No rows to export");
    const line = (r) => [
      r.item_name, r.stock_qty, money(r.stock_amount),
      r.month.qty, money(r.month.upi), money(r.month.cash), money(r.month.pending), money(r.month.amount),
      r.balance_qty, money(r.balance_amount),
    ];
    const total = ["TOTAL",
      sum((r) => r.stock_qty), money(sum((r) => r.stock_amount)),
      sum((r) => r.month.qty), money(sum((r) => r.month.upi)), money(sum((r) => r.month.cash)), money(sum((r) => r.month.pending)), money(sum((r) => r.month.amount)),
      sum((r) => r.balance_qty), money(sum((r) => r.balance_amount)),
    ];
    downloadCsv(`beverages-report-${fromDate}-to-${toDate}.csv`,
      ["Item", "Stock Qty", "Pay Amt", "Sales Qty", "UPI", "Cash", "Pending", "T-Amt", "Balance Qty", "Balance T-Amt"],
      [...rows.map(line), total]);
  };

  // Qty | UPI | Cash | Pending | T-Amt of one sales group
  const salesRow = (s, first) => [
    <TableCell key="q" sx={first ? { ...num, ...divider } : num}>{s.qty}</TableCell>,
    <TableCell key="u" sx={right}>{blank(s.upi)}</TableCell>,
    <TableCell key="c" sx={right}>{blank(s.cash)}</TableCell>,
    <TableCell key="p" sx={right}>{blank(s.pending)}</TableCell>,
    <TableCell key="t" sx={amt}>{money(s.amount)}</TableCell>,
  ];
  const salesTotal = (k, first) => [
    <TableCell key="q" sx={first ? { ...totQty, ...divider } : totQty}>{sum((r) => r[k].qty)}</TableCell>,
    <TableCell key="u" sx={totRight}>{money(sum((r) => r[k].upi))}</TableCell>,
    <TableCell key="c" sx={totRight}>{money(sum((r) => r[k].cash))}</TableCell>,
    <TableCell key="p" sx={totRight}>{money(sum((r) => r[k].pending))}</TableCell>,
    <TableCell key="t" sx={totAmt}>{money(sum((r) => r[k].amount))}</TableCell>,
  ];
  const salesHead = (first) => [
    <TableCell key="q" sx={first ? { ...head, ...divider, textAlign: "center" } : { ...head, textAlign: "center" }}>Qty</TableCell>,
    <TableCell key="u" sx={{ ...head, textAlign: "right" }}>UPI</TableCell>,
    <TableCell key="c" sx={{ ...head, textAlign: "right" }}>Cash</TableCell>,
    <TableCell key="p" sx={{ ...head, textAlign: "right" }}>Pending</TableCell>,
    <TableCell key="t" sx={{ ...head, textAlign: "right" }}>T-Amt</TableCell>,
  ];

  return (
    // inside the Beverages (stock) page it takes that page's padding and background
    <Box sx={embedded ? { color: "#fff" } : { p: { xs: 1, sm: 2 }, bgcolor: "#0E1729", minHeight: "100%", color: "#fff" }}>
      {/* title and filters on one line */}
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}>
        <Typography sx={{ fontSize: "16px", fontWeight: 700, whiteSpace: "nowrap", pb: 0.6, mr: 5 }}>Beverages Stock-Sales-Balance Report</Typography>
        <Box>
          <Typography sx={fieldLabel}>FROM</Typography>
          <TextField type="date" size="small" value={fromDate} onChange={(e) => e.target.value && setFromDate(e.target.value)} sx={{ width: 170, ...darkField }} />
        </Box>
        <Box>
          <Typography sx={fieldLabel}>TO</Typography>
          <TextField type="date" size="small" value={toDate} onChange={(e) => e.target.value && setToDate(e.target.value)} sx={{ width: 170, ...darkField }} />
        </Box>
        {/* quick periods: this month (1st to today) / today */}
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button size="small" onClick={() => setPeriod(monthStart, todayStr)}
            sx={{ ...viewBtn, ...(view === "MONTH" ? { bgcolor: "#2C8D8D", color: "#fff", borderColor: "#2C8D8D" } : {}) }}>THIS MONTH</Button>
          <Button size="small" onClick={() => setPeriod(todayStr, todayStr)}
            sx={{ ...viewBtn, ...(view === "TODAY" ? { bgcolor: "#c62828", color: "#fff", borderColor: "#c62828" } : {}) }}>TODAY SALE</Button>
        </Box>
        <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
          <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={fetchData} sx={smallBtn}>Refresh</Button>
          <Button size="small" startIcon={<FileDownloadIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={exportCsv} sx={smallBtn}>Export</Button>
        </Box>
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" height={160}><CircularProgress size={28} sx={{ color: "#00d7d7" }} /></Box>
      ) : (
        <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69", bgcolor: "#0b1120" }}>
          <Table size="small" sx={{ minWidth: 980 }}>
            <TableHead>
              <TableRow>
                <TableCell colSpan={3} sx={group}>In Stock</TableCell>
                <TableCell colSpan={5} sx={{ ...group, ...divider, ...(view === "TODAY" ? { bgcolor: "#3a2a10" } : {}) }}>{salesTitle}</TableCell>
                <TableCell colSpan={2} sx={{ ...group, ...divider }}>Stock Balance</TableCell>
              </TableRow>
              <TableRow sx={{ bgcolor: "#131B2E" }}>
                <TableCell sx={head}>Items</TableCell>
                <TableCell sx={{ ...head, textAlign: "center" }}>Qty</TableCell>
                <TableCell sx={{ ...head, textAlign: "right" }}>Pay Amt</TableCell>
                {salesHead(true)}
                <TableCell sx={{ ...head, ...divider, textAlign: "center" }}>Qty</TableCell>
                <TableCell sx={{ ...head, textAlign: "right" }}>T-Amt</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={10} sx={{ ...cell, textAlign: "center", color: "#8899bb", py: 3 }}>No stock / sales in this period</TableCell></TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.stock_item_id} hover>
                  <TableCell sx={{ ...cell, fontWeight: 600 }}>{r.item_name}</TableCell>
                  <TableCell sx={{ ...num, fontWeight: 700 }}>{r.stock_qty}</TableCell>
                  <TableCell sx={amt}>{money(r.stock_amount)}</TableCell>
                  {salesRow(r.month, true)}
                  <TableCell sx={{ ...num, ...divider, fontWeight: 700 }}>{r.balance_qty}</TableCell>
                  <TableCell sx={amt}>{money(r.balance_amount)}</TableCell>
                </TableRow>
              ))}
              {rows.length > 0 && (
                <TableRow sx={{ bgcolor: "#131B2E" }}>
                  <TableCell sx={{ ...cell, fontWeight: 800 }}>TOTAL</TableCell>
                  <TableCell sx={totQty}>{sum((r) => r.stock_qty)}</TableCell>
                  <TableCell sx={totAmt}>{money(sum((r) => r.stock_amount))}</TableCell>
                  {salesTotal("month", true)}
                  <TableCell sx={{ ...totQty, ...divider }}>{sum((r) => r.balance_qty)}</TableCell>
                  <TableCell sx={totAmt}>{money(sum((r) => r.balance_amount))}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
