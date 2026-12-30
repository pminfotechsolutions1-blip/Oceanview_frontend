import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem, Button, CircularProgress, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import API from "../../API/API";
import { appConfirm } from "../../components/common/ConfirmDialog";
import { colorBtn } from "../mobile/mobileButton";

// Edit Record dialog buttons: the Reservation page's glass button (moving shine, press-down), fixed width
const dlgBtn = (c) => ({ ...colorBtn(c, "36px"), flex: "0 0 auto", minWidth: 110, fontWeight: "bold", letterSpacing: "0.5px" });

const api = new API();

const darkInputStyle = {
  bgcolor: "#ffffff",
  color: "#000000",
  border: "1px solid #999",
  borderRadius: "0px",
  height: "28px",
  "& .MuiInputBase-root": {
    height: "28px",
    color: "#000000 !important",
    WebkitTextFillColor: "#000000 !important",
    fontSize: "12px",
  },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-icon": { color: "#000000" },
  "& .MuiInputBase-input": {
    padding: "2px 8px",
    color: "#000000 !important",
    WebkitTextFillColor: "#000000 !important",
    fontWeight: "bold",
    "&::placeholder": {
      color: "#666666 !important",
      WebkitTextFillColor: "#666666 !important",
      opacity: 1,
    }
  }
};

const tableHeaderStyle = {
  bgcolor: "#ffffff !important",
  color: "#333333",
  fontSize: "11px",
  fontWeight: "bold",
  border: "1px solid #ddd",
  textAlign: "center",
  whiteSpace: "nowrap",
  py: 0.5,
  px: 0.5,
};

const tableCellStyle = {
  color: "#333333",
  fontSize: "11px",
  fontWeight: "normal",
  border: "1px solid #ddd",
  textAlign: "center",
  whiteSpace: "normal",
  wordBreak: "break-word",
  py: 0.5,
  px: 0.5,
};

const getStatusTextColor = (statusStr) => {
  const upper = String(statusStr || "").toUpperCase().trim();
  if (upper === "CHECK IN") {
    return "#f70404ff"; // Red
  }
  if (upper === "CONTINUE") {
    return "#0096FF"; // Blue
  }
  if (upper === "CHECK OUT") {
    return "#00BD16"; // Green
  }
  return "#000000";
};

const toTitleCase = (str) => {
  if (!str) return "";
  return String(str).replace(/[a-zA-Z0-9]+/g, (txt) => {
    const upperTxt = txt.toUpperCase();
    if (["GST", "ID", "PH", "NO", "URL", "AC", "CP", "EP", "UPI"].includes(upperTxt)) {
      return upperTxt;
    }
    return txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase();
  });
};

// Pay Mode filter checkboxes (same matching as the backend pay_mode filter)
const PAY_MODE_OPTIONS = [
  { key: "cash", label: "Cash", color: "#2e7d32" },
  { key: "upi", label: "UPI", color: "#1a73e8" },
  { key: "card", label: "Card", color: "#6a1b9a" },
  { key: "bank", label: "Bank", color: "#00838f" },
  { key: "cheque", label: "Cheque", color: "#795548" },
  { key: "credit", label: "Credit", color: "#9c27b0" },
];
const PAY_MODE_WORDS = {
  cash: ["CASH"],
  upi: ["UPI", "GPAY", "PHONEPE", "PAYTM"],
  card: ["CARD"],
  bank: ["BANK", "NEFT", "RTGS", "IMPS"],
  cheque: ["CHEQUE", "CHQ"],
  // credit: only rows carrying a credit amount ("Check In (Credit)" labels carry none)
};
// "... (Settlement)" rows: the amount was settled into the bill, not received as an advance,
// so their Advance and Pay Mode columns stay empty
const isSettlementRow = (row) =>
  String(row.entry_details || row.entrey_details || row.status || "").toUpperCase().includes("(SETTLEMENT)");

const matchesPayMode = (row, modes) => {
  if (isSettlementRow(row)) return false;
  const payMode = String(row.pay_mode || row.payment_mode || "").toUpperCase();
  const hasAmount = parseFloat(row.payment || row.payment_amt || 0) > 0 || parseFloat(row.advance_amt || row.advance || 0) > 0;
  return modes.some((mode) =>
    parseFloat(row[mode] || 0) > 0 ||
    (hasAmount && (PAY_MODE_WORDS[mode] || []).some((w) => payMode.includes(w)))
  );
};

const renderStatusContent = (rawStatus, isSelected) => {
  if (!rawStatus) return "";
  // "Check In Continue" is shown as "Check In (Continue)" so the bracket part gets the red highlight
  const formattedStr = toTitleCase(String(rawStatus).trim()).replace(/^(Check In) Continue$/, "$1 (Continue)");

  const bracketIndex = formattedStr.indexOf("(");
  // Beverages (Item XN): bracket in red, only the "X" in black
  const bev = formattedStr.match(/^((?:Pending )?Beverages )(\(.*)( X)(\d+\))$/i);
  if (bev) {
    const red = isSelected ? "#ff9999" : "#d32f2f";
    return (
      <span style={{ color: isSelected ? "#ffffff" : "#333333", fontWeight: "normal" }}>
        <span>{bev[1]}</span>
        <span style={{ color: red }}>{bev[2]}</span>
        <span>{bev[3].toLowerCase()}&nbsp;</span>
        <span style={{ color: red }}>{bev[4]}</span>
      </span>
    );
  }
  if (bracketIndex !== -1) {
    const mainText = formattedStr.substring(0, bracketIndex);
    const bracketText = formattedStr.substring(bracketIndex);
    return (
      <span style={{ color: isSelected ? "#ffffff" : "#333333", fontWeight: "normal" }}>
        <span>{mainText}</span>
        <span style={{ color: isSelected ? "#ff9999" : "#d32f2f", fontWeight: "normal" }}>{bracketText}</span>
      </span>
    );
  }

  return <span style={{ color: isSelected ? "#ffffff" : "#333333", fontWeight: "normal" }}>{formattedStr}</span>;
};

export default function UserDateWiseEntryReport() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState({});
  const [usersList, setUsersList] = useState(["ALL"]);

  // ── Edit record (same as User Shift): user name + transaction time ──
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ unique_key: "", user_name: "", transaction_time: "", can_delete: false, label: "" });

  // Only audit entries may be deleted here: Check In Remove, Reservation (Edit), Tariff(change).
  // They must be transaction rows (TX-) so the delete never touches a real booking.
  const isDeletableAudit = (row) => {
    const id = String(row.id || "");
    const d = String(row.entry_details || row.entrey_details || "").toUpperCase().replace(/\s+/g, " ");
    // Reservation (Delete) rows: the backend only removes reservations already in Deleted status
    if (/^RES-\d+$/.test(id)) return d.includes("RESERVATION (DELETE)");
    if (!/^TX-\d+$/.test(id)) return false;
    return d.includes("REMOVE") || d.includes("RESERVATION (EDIT)") || d.includes("RESERVATION EDIT") || d.includes("PRICE APPROVAL")
      || d.replace(/\s/g, "").includes("TARIFF(CHANGE)");
  };
  const [submitting, setSubmitting] = useState(false);

  // Map a report row id to the key the shift-record update API understands
  const toShiftUniqueKey = (row) => {
    const id = String(row.id || "");
    const details = String(row.entry_details || row.entrey_details || "").toUpperCase();
    let m;
    if ((m = id.match(/^TX-(\d+)$/))) return `DAY_TX_${m[1]}`;
    if ((m = id.match(/^CI-UPD-(\d+)$/))) return `CHK_IN_UPD_${m[1]}`; // time comes from updated_at
    if ((m = id.match(/^CI-(\d+)$/))) return `CHK_IN_${m[1]}`;
    if ((m = id.match(/^CO-(\d+)$/))) return `CHK_OUT_${m[1]}`;
    if ((m = id.match(/^GAS-(\d+)$/))) return `DAY_TX_SRV-${m[1]}`;
    if ((m = id.match(/^RS-(\d+)$/))) return `ROOM_SHIFT_${m[1]}`;
    if ((m = id.match(/^MNT-(\d+)/))) return `MNT-${m[1]}`;
    if ((m = id.match(/^RES-(\d+)$/))) return details.includes("NO SHOW") ? `RES_NOSHOW_${m[1]}` : `RES_${m[1]}`;
    return "";
  };

  const isSuperAdmin = (() => {
    let role = localStorage.getItem("role") || "";
    try { role = JSON.parse(localStorage.getItem("user") || "{}")?.role || role; } catch (_) { /* keep stored role */ }
    return String(role).toLowerCase() === "superadmin";
  })();

  // Super Admin may delete any row the backend can delete. Each key deletes the REAL record behind
  // the row, so the warning names it. Returns null for rows that cannot be deleted (e.g. RMS-).
  const getFullDeleteTarget = (row) => {
    const id = String(row.id || "");
    const amt = parseFloat(row.payment || row.payment_amt || row.advance_amt || row.advance || 0);
    let m;
    if ((m = id.match(/^TX-(\d+)$/))) return { key: `DAY_TX_${m[1]}`, warning: `This permanently deletes the payment / transaction entry${amt ? ` (Rs. ${amt.toFixed(2)})` : ""}.\nThe guest's advance and balance amounts are NOT changed.` };
    if ((m = id.match(/^CI-UPD-(\d+)$/))) return { key: `CHK_IN_UPD_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record (guest details, stay, amounts, credit), not just this edit entry." };
    if ((m = id.match(/^CI-(\d+)$/))) return { key: `CHK_IN_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record (guest details, stay, amounts, credit)." };
    if ((m = id.match(/^CO-(\d+)$/))) return { key: `CHK_OUT_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record of this check-out (guest details, stay, amounts, credit)." };
    if ((m = id.match(/^GAS-(\d+)$/))) return { key: `SRV-${m[1]}`, warning: "This permanently deletes the additional service entry." };
    if ((m = id.match(/^RS-(\d+)$/))) return { key: `ROOM_SHIFT_${m[1]}`, warning: "This permanently deletes the room shift record." };
    if ((m = id.match(/^MNT-(\d+)/))) return { key: `MNT-${m[1]}`, warning: "This permanently deletes the maintenance record." };
    if ((m = id.match(/^RES-(\d+)$/))) return { reservationId: m[1], warning: "This deletes the reservation and frees its booked rooms." };
    return null;
  };

  const handleRowDoubleClick = (row) => {
    const uniqueKey = toShiftUniqueKey(row);
    const fullDelete = isSuperAdmin ? getFullDeleteTarget(row) : null;
    if (!uniqueKey && !fullDelete) {
      toast.info("This record cannot be edited here.");
      return;
    }
    const raw = row.action_time || "";
    const t = raw && dayjs(raw).isValid() ? dayjs(raw) : dayjs(row.entry_date_time, "DD-MM-YYYY hh:mm A");
    const isAudit = isDeletableAudit(row);
    setEditForm({
      unique_key: uniqueKey,
      user_name: String(row.user_name || "").toUpperCase(),
      transaction_time: (t && t.isValid() ? t : dayjs()).format("YYYY-MM-DDTHH:mm:ss"),
      can_delete: isAudit || !!fullDelete,
      // Audit rows keep their existing safe delete; everything else goes through the Super Admin path
      full_delete: isAudit ? null : fullDelete,
      label: `${row.room_no || ""} ${row.entry_details || ""}`.trim(),
    });
    setEditModalOpen(true);
  };

  const reloadReport = () => {
    let params = { statusFilter };
    if (filterType === "today") params.today = true;
    else if (filterType === "yesterday") params.yesterday = true;
    else params = { ...params, from_date: fromDate, to_date: toDate };
    fetchReport(params);
  };

  const handleDeleteRecord = async () => {
    if (!editForm.can_delete) return;
    const full = editForm.full_delete;
    if (!full && !editForm.unique_key) return;
    const question = full
      ? `WARNING - SUPER ADMIN DELETE\n\n${editForm.label}\n\n${full.warning}\nThis cannot be undone. Delete?`
      : `Delete this record?\n${editForm.label}`;
    if (!await appConfirm(question)) return;
    setSubmitting(true);
    try {
      let res;
      if (full?.reservationId) {
        // Normal reservation delete: frees the rooms and marks the reservation Deleted
        res = await api.delete(`api/reservations/${full.reservationId}`);
      } else {
        res = await api.post("api/shifts/records/delete", { unique_key: full ? full.key : editForm.unique_key });
      }
      toast.success(res.data?.message || "Record deleted successfully!");
      setEditModalOpen(false);
      reloadReport();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete record");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateRecord = async () => {
    if (!editForm.unique_key) return;
    setSubmitting(true);
    try {
      const res = await api.post("api/shifts/records/update", {
        unique_key: editForm.unique_key,
        user_name: editForm.user_name,
        transaction_time: dayjs(editForm.transaction_time).format("YYYY-MM-DD HH:mm:ss"),
      });
      toast.success(res.data?.message || "Record updated successfully!");
      setEditModalOpen(false);
      reloadReport();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update record");
    } finally {
      setSubmitting(false);
    }
  };
  const [selectedUser, setSelectedUser] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [filterType, setFilterType] = useState("custom");
  const [fromDate, setFromDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [selectedRow, setSelectedRow] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null); // null | "available" | "notready" | "checkin" | "checkout"
  const [payModeFilter, setPayModeFilter] = useState([]); // any of "cash" | "upi" | "card" | "bank" | "cheque"

  const isAvailableRow = (item) => {
    const statusStr = String(item.entry_details || item.entrey_details || item.status || "").toLowerCase();
    const guestStr = String(item.guest_name || "").toLowerCase();
    const rawStr = `${statusStr} ${guestStr}`;

    if (rawStr.includes("not ready") || rawStr.includes("notready") || rawStr.includes("dirty")) {
      return false;
    }

    return (
      statusStr.includes("available") ||
      statusStr.includes("room ready") ||
      statusStr.includes("vacant") ||
      guestStr.includes("available") ||
      guestStr.includes("room ready")
    );
  };

  const isNotReadyRow = (item) => {
    const statusStr = String(item.entry_details || item.entrey_details || item.status || "").toLowerCase();
    const guestStr = String(item.guest_name || "").toLowerCase();
    const rawStr = `${statusStr} ${guestStr}`;

    return (
      rawStr.includes("not ready") ||
      rawStr.includes("notready") ||
      rawStr.includes("dirty") ||
      rawStr.includes("cleaning") ||
      rawStr.includes("unclean") ||
      guestStr.includes("not ready") ||
      guestStr.includes("dirty")
    );
  };

  const isCheckInRow = (item) => {
    const statusStr = String(item.entry_details || item.entrey_details || item.status || "").toLowerCase();
    const guestStr = String(item.guest_name || "").toLowerCase();
    const rawStr = `${statusStr} ${guestStr}`;

    if (rawStr.includes("check out") || rawStr.includes("checkout")) {
      return false;
    }
    // Check In (Credit) belongs to the Credit filter; Check In Update / Continue are edits, not check-ins
    if (statusStr.includes("credit") || statusStr.includes("update") || statusStr.includes("continue")) {
      return false;
    }

    return (
      statusStr.includes("check in") ||
      statusStr.includes("checkin") ||
      statusStr.includes("occupied") ||
      statusStr.includes("checked in") ||
      statusStr.includes("checked-in")
    );
  };

  const isCheckOutRow = (item) => {
    // additional-service rows (e.g. a "Late Checkout" charge) are not checkouts
    if (String(item.id || "").startsWith("GAS-")) return false;
    const statusStr = String(item.entry_details || item.entrey_details || item.status || "").toLowerCase();
    const guestStr = String(item.guest_name || "").toLowerCase();
    const rawStr = `${statusStr} ${guestStr}`;

    return (
      rawStr.includes("check out") ||
      rawStr.includes("checkout") ||
      rawStr.includes("checked out") ||
      rawStr.includes("checked-out")
    );
  };

  const fetchReport = async (params = {}) => {
    setLoading(true);
    try {
      let queryStr = "";
      if (params.today) {
        queryStr = "?today=true";
      } else if (params.yesterday) {
        queryStr = "?yesterday=true";
      } else if (params.this_month) {
        queryStr = "?this_month=true";
      } else if (params.from_date && params.to_date) {
        queryStr = `?from_date=${params.from_date}&to_date=${params.to_date}`;
      } else {
        queryStr = `?from_date=${fromDate}&to_date=${toDate}`;
      }

      if (selectedUser && selectedUser !== "ALL") {
        queryStr += `&selected_user=${encodeURIComponent(selectedUser)}&user_name=${encodeURIComponent(selectedUser)}`;
      }

      const activeStatus = params.statusFilter !== undefined ? params.statusFilter : statusFilter;
      if (activeStatus) {
        queryStr += `&status=${encodeURIComponent(activeStatus)}`;
      }

      const activePayModes = params.payModeFilter !== undefined ? params.payModeFilter : payModeFilter;
      if (activePayModes.length > 0) {
        queryStr += `&pay_mode=${encodeURIComponent(activePayModes.join(","))}`;
      }

      const res = await api.get(`api/reports/user-report${queryStr}`);
      const resData = res?.data || res || {};

      const dataList = resData.data || [];
      setReportData(dataList);
      setSummary(resData.summary || {});

      if (Array.isArray(resData.users_list) && resData.users_list.length > 0) {
        setUsersList(resData.users_list);
      }
      if (resData.selected_user) {
        setSelectedUser(resData.selected_user);
      }

      // A search is active: re-run it for the newly selected date(s) so the table follows the date
      if (!params.skipSearch && (searchQuery || "").trim()) {
        let sFrom = params.from_date || fromDate;
        let sTo = params.to_date || toDate;
        if (params.today) {
          sFrom = sTo = dayjs().format("YYYY-MM-DD");
        } else if (params.yesterday) {
          sFrom = sTo = dayjs().subtract(1, "day").format("YYYY-MM-DD");
        } else if (params.this_month) {
          sFrom = dayjs().startOf("month").format("YYYY-MM-DD");
          sTo = dayjs().endOf("month").format("YYYY-MM-DD");
        }
        await handleSearch(searchQuery, { from: sFrom, to: sTo });
      }
    } catch (e) {
      console.error("Failed to fetch user report:", e);
      setReportData([]);
      setSummary({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport({ from_date: fromDate, to_date: toDate });
  }, []);

  const handleStatusFilterToggle = (targetStatus) => {
    const nextStatus = statusFilter === targetStatus ? null : targetStatus;
    setStatusFilter(nextStatus);

    let params = {};
    if (filterType === "today") params.today = true;
    else if (filterType === "yesterday") params.yesterday = true;
    else if (filterType === "this_month") params.this_month = true;
    else params = { from_date: fromDate, to_date: toDate };

    if (nextStatus) {
      params.statusFilter = nextStatus;
    }
    fetchReport(params);
  };

  // Pay Mode checkboxes: several can be ticked together (e.g. Cash + UPI)
  const handlePayModeToggle = (mode) => {
    const next = payModeFilter.includes(mode)
      ? payModeFilter.filter((m) => m !== mode)
      : [...payModeFilter, mode];
    setPayModeFilter(next);

    let params = { statusFilter, payModeFilter: next };
    if (filterType === "today") params.today = true;
    else if (filterType === "yesterday") params.yesterday = true;
    else if (filterType === "this_month") params.this_month = true;
    else params = { ...params, from_date: fromDate, to_date: toDate };
    fetchReport(params);
  };

  const handleFilterClick = (type) => {
    setFilterType(type);
    let params = { statusFilter };
    if (type === "today") {
      const t = dayjs().format("YYYY-MM-DD");
      setFromDate(t);
      setToDate(t);
      params.today = true;
    } else if (type === "yesterday") {
      const y = dayjs().subtract(1, "day").format("YYYY-MM-DD");
      setFromDate(y);
      setToDate(y);
      params.yesterday = true;
    } else if (type === "this_month") {
      const start = dayjs().startOf("month").format("YYYY-MM-DD");
      const monthEnd = dayjs().endOf("month").format("YYYY-MM-DD"); // to_date is inclusive
      setFromDate(start);
      setToDate(monthEnd);
      params.from_date = start;
      params.to_date = monthEnd;
    }
    fetchReport(params);
  };

  const handleCustomDateSearch = () => {
    setFilterType("custom");
    fetchReport({ from_date: fromDate, to_date: toDate, statusFilter });
  };

  const handleUserChange = (u) => {
    setSelectedUser(u);
    let params = { statusFilter };
    if (filterType === "today") params.today = true;
    else if (filterType === "yesterday") params.yesterday = true;
    else if (filterType === "this_month") params.this_month = true;
    else params = { from_date: fromDate, to_date: toDate, statusFilter };

    setTimeout(() => {
      fetchReport(params);
    }, 0);
  };

  const formatCurrency = (val) => {
    const num = parseFloat(val || 0);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  const formatDateTimeWithSeconds = (row) => {
    const raw = row.action_time || row.created_at || row.transaction_time;
    if (raw && dayjs(raw).isValid()) {
      return dayjs(raw).format("DD-MM-YYYY hh:mm:ss A");
    }
    const str = row.entry_date_time || row.entrey_date_time || "";
    if (!str) return "";
    let d = dayjs(str, ["DD-MM-YYYY hh:mm:ss A", "DD-MM-YYYY hh:mm A", "DD-MM-YYYY HH:mm:ss", "DD-MM-YYYY HH:mm", "YYYY-MM-DD HH:mm:ss", "YYYY-MM-DDTHH:mm:ss"]);
    if (d.isValid()) {
      return d.format("DD-MM-YYYY hh:mm:ss A");
    }
    return str;
  };

  const handleSearch = async (query, range = null) => {
    const trimmed = (query || "").trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    setSearchLoading(true);
    try {
      // Search within the selected date(s): Today / a picked date / This Month
      const sFrom = range?.from || fromDate;
      const sTo = range?.to || toDate;
      const res = await api.get(`api/reports/user-report/search?search=${encodeURIComponent(trimmed)}&from_date=${sFrom}&to_date=${sTo}`);
      const resData = res?.data || res || {};
      const dataList = resData.data || [];
      setSearchResults(dataList);
      setSummary(resData.summary || summary);
    } catch (e) {
      console.error("Search API failed:", e);
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  // search while typing (a short pause after the last key), not only on Enter
  useEffect(() => {
    const q = (searchQuery || "").trim();
    if (!q) return undefined;
    const t = setTimeout(() => handleSearch(q), 450);
    return () => clearTimeout(t);
  }, [searchQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults(null);
    // the totals were the search's: load the report's own totals again (without re-running the old search)
    let params = { statusFilter, skipSearch: true };
    if (filterType === "today") params.today = true;
    else if (filterType === "yesterday") params.yesterday = true;
    else params = { ...params, from_date: fromDate, to_date: toDate };
    fetchReport(params);
  };

  const isMaintenance = (row) => {
    const id = String(row.id || "");
    const entryDetails = String(row.entry_details || row.entrey_details || "").toLowerCase();
    return id.startsWith("MNT-") || entryDetails.startsWith("maintenance");
  };

  const getFormattedGuestName = (row) => {
    const name = String(row.guest_name || "").trim();
    const lowerName = name.toLowerCase();
    const entryDetails = String(row.entry_details || row.entrey_details || "").toLowerCase();

    if (
      entryDetails.includes("available") ||
      entryDetails.includes("room ready") ||
      lowerName.includes("room available") ||
      lowerName.includes("room ready")
    ) {
      return "";
    }
    return name;
  };


  // Use search API results if available, otherwise use date-based report data
  const baseData = searchResults !== null ? searchResults : reportData;
  // A search of 1-4 digits is a room number: keep only that room's rows (the server search also
  // matches those digits inside booking ids / phone numbers, e.g. "306" found room 405's TRB-...0306...)
  const roomSearch = searchResults !== null && /^\d{1,4}$/.test((searchQuery || "").trim()) ? searchQuery.trim() : null;
  const filteredData = baseData.filter((item) => {
    if (roomSearch && String(item.room_no || item.room_number || "").trim() !== roomSearch) return false;
    const matchUser =
      !selectedUser || selectedUser === "ALL" ||
      String(item.user_name || "").toUpperCase() === selectedUser.toUpperCase();

    if (!matchUser) return false;

    if (payModeFilter.length > 0 && !matchesPayMode(item, payModeFilter)) return false;

    if (statusFilter === "available") {
      return isAvailableRow(item);
    } else if (statusFilter === "notready") {
      return isNotReadyRow(item);
    } else if (statusFilter === "checkin") {
      return isCheckInRow(item);
    } else if (statusFilter === "checkout") {
      return isCheckOutRow(item);
    } else if (statusFilter === "advance") {
      // Same rule as the backend: rows whose Advance column shows an amount
      // (a plain Check In row shows 0.00 Advance, its advance is on its own Room Advance row)
      const d = String(item.entry_details || item.entrey_details || "").toUpperCase().trim();
      const isCheckIn = (["CHECK IN", "CHECK-IN", "CHECKIN"].includes(d) || /^CHECK[ -]?IN \(/.test(d)) && !d.includes("ADVANCE");
      return !isCheckIn && !isSettlementRow(item) && parseFloat(item.advance_amt || item.advance || item.total_adv || 0) > 0;
    } else if (statusFilter === "beverages") {
      return String(item.id || "").startsWith("STK-");
    }

    return true;
  });

  const getSummaryTotals = () => {
    let bal = parseFloat(summary.total_balance ?? summary.balance ?? 0);
    let cash = parseFloat(summary.total_cash ?? summary.cash ?? 0);
    let upi = parseFloat(summary.total_upi ?? summary.upi ?? 0);
    let card = parseFloat(summary.total_card ?? summary.card ?? 0);
    let bank = parseFloat(summary.total_bank ?? summary.bank ?? 0);
    let cheque = parseFloat(summary.total_cheque ?? summary.cheque ?? 0);
    let credit = parseFloat(summary.total_credit ?? summary.credit ?? 0);
    let refund = parseFloat(summary.total_refund ?? summary.refund ?? 0);

    // Always calculate bal from filteredData if bal is 0 or when filters applied
    // Backend BALANCE is the live pending balance of the stays in this report; 0 is a real value,
    // so only fall back to summing rows when the backend did not send a balance at all
    if ((summary.total_balance === undefined && summary.balance === undefined) && filteredData.length > 0) {
      filteredData.forEach((row) => {
        const isReservation = String(row.entry_details || row.entrey_details || row.status || "").toLowerCase().includes("reservation");
        if (!isReservation) {
          const rowBal = parseFloat(
            row.balance !== undefined && row.balance !== null
              ? row.balance
              : (row.balance_amt !== undefined && row.balance_amt !== null
                ? row.balance_amt
                : (parseFloat(row.gross_amt || row.gross_amount || 0) - parseFloat(row.advance_amt || row.advance || row.total_adv || 0) - parseFloat(row.credit || 0)))
          );
          if (rowBal > 0) bal += rowBal;
        }
      });
    }

    const isFiltered = !!statusFilter || payModeFilter.length > 0 || (selectedUser && selectedUser !== "ALL") || !!roomSearch;

    if (isFiltered) {
      bal = 0; cash = 0; upi = 0; card = 0; bank = 0; cheque = 0; credit = 0; refund = 0;
      filteredData.forEach((row) => {
        const isReservation = String(row.entry_details || row.entrey_details || row.status || "").toLowerCase().includes("reservation");
        if (!isReservation) {
          const rowBal = parseFloat(
            row.balance !== undefined && row.balance !== null
              ? row.balance
              : (row.balance_amt !== undefined && row.balance_amt !== null
                ? row.balance_amt
                : (parseFloat(row.gross_amt || row.gross_amount || 0) - parseFloat(row.advance_amt || row.advance || row.total_adv || 0) - parseFloat(row.credit || 0)))
          );
          if (rowBal > 0) bal += rowBal;
        }
        cash += parseFloat(row.cash || 0);
        upi += parseFloat(row.upi || 0);
        card += parseFloat(row.card || 0);
        bank += parseFloat(row.bank || 0);
        cheque += parseFloat(row.cheque || 0);
        credit += parseFloat(row.credit || 0);
        refund += parseFloat(row.refund || 0);
      });
    }

    return { balance: bal, cash, upi, card, bank, cheque, credit, refund };
  };

  const calculatedTotals = getSummaryTotals();

  return (
    <Box sx={{
      width: "100%",
      height: "100%",
      bgcolor: "#ffffff",
      display: "flex",
      flexDirection: "column",
      p: 1,
      color: "#000",
      overflow: "auto",
      '&::-webkit-scrollbar': { height: '8px', width: '8px' },
      '&::-webkit-scrollbar-track': { bgcolor: '#f0f0f0' },
      '&::-webkit-scrollbar-thumb': { bgcolor: '#aaa', borderRadius: '4px' },
      '&::-webkit-scrollbar-corner': { bgcolor: '#f0f0f0' },
      '*::-webkit-scrollbar': { height: '8px', width: '8px' },
      '*::-webkit-scrollbar-track': { bgcolor: '#f0f0f0' },
      '*::-webkit-scrollbar-thumb': { bgcolor: '#aaa', borderRadius: '4px' },
      '*::-webkit-scrollbar-corner': { bgcolor: '#f0f0f0' }
    }}>
      {/* ── TOP CONTROLS & SUMMARY BAR ── */}
      <Box sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justify: "space-between",
        bgcolor: "#f0f4f8",
        border: "1px solid #c0c0c0",
        p: 1,
        mb: 1,
        gap: 1
      }}>
        {/* Title */}
        <Typography sx={{ fontSize: "15px", fontWeight: "bold", color: "#1a3e6f" }}>
          User Date Wise Entry Report
        </Typography>

        {/* Search Input */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography sx={{ fontSize: "11px", color: "#333", fontWeight: "bold" }}>Search:</Typography>
          <TextField
            size="small"
            placeholder="BOOKING ID / ROOM NO"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!e.target.value.trim()) {
                clearSearch();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearch(searchQuery);
              }
            }}
            sx={{ ...darkInputStyle, width: "180px" }}
          />
          {searchResults !== null && (
            <Button
              size="small"
              onClick={clearSearch}
              sx={{ bgcolor: "#d32f2f", color: "#fff", fontSize: "10px", height: "28px", px: 1, ml: 0.5, minWidth: "auto", fontWeight: "bold", '&:hover': { bgcolor: '#b71c1c' } }}
            >
              ✕
            </Button>
          )}
        </Box>

        {/* Direct Single Date Picker */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography sx={{ fontSize: "11px", color: "#333", fontWeight: "bold" }}>Date:</Typography>
          <DatePicker
            selected={fromDate ? dayjs(fromDate).toDate() : new Date()}
            onChange={(d) => {
              if (d) {
                const sStr = dayjs(d).format("YYYY-MM-DD");
                setFromDate(sStr);
                setToDate(sStr);
                // "custom" so later filter toggles reload THIS date (not "today=true")
                setFilterType("custom");
                fetchReport({ from_date: sStr, to_date: sStr, statusFilter });
              }
            }}
            dateFormat="dd-MM-yyyy"
            customInput={
              <input
                className="light-date-input"
                style={{
                  backgroundColor: "#ffffff", color: "#000000", WebkitTextFillColor: "#000000",
                  border: "1px solid #999", height: "28px", padding: "0 8px", fontSize: "12px",
                  outline: "none", width: "115px", cursor: "pointer", textAlign: "center", fontWeight: "bold"
                }}
              />
            }
          />
        </Box>

        {/* Direct Month & Year Picker */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography sx={{ fontSize: "11px", color: "#333", fontWeight: "bold" }}>Month</Typography>
          <DatePicker
            selected={fromDate ? dayjs(fromDate).toDate() : new Date()}
            showMonthYearPicker
            dateFormat="MMMM yyyy"
            onChange={(d) => {
              if (d) {
                const start = dayjs(d).startOf("month").format("YYYY-MM-DD");
                // last day of the picked month (the API's to_date is inclusive; the next month's 1st
                // pulled in that whole day, e.g. November showed 01-12 records)
                const monthEnd = dayjs(d).endOf("month").format("YYYY-MM-DD");
                setFromDate(start);
                setToDate(monthEnd);
                // "custom" so later filter toggles reload the PICKED month (not the current month)
                setFilterType("custom");
                fetchReport({ from_date: start, to_date: monthEnd, statusFilter });
              }
            }}
            customInput={
              <input
                className="light-date-input"
                style={{
                  backgroundColor: "#ffffff", color: "#000000", WebkitTextFillColor: "#000000",
                  border: "1px solid #999", height: "28px", padding: "0 8px", fontSize: "12px",
                  outline: "none", width: "145px", cursor: "pointer", textAlign: "center", fontWeight: "bold"
                }}
              />
            }
          />
        </Box>

        {/* Quick Date Filter Buttons */}
        <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
          <Button
            size="small"
            onClick={() => handleFilterClick("today")}
            sx={{
              bgcolor: filterType === "today" ? "#1a73e8" : "#ffffff",
              color: filterType === "today" ? "#fff" : "#000",
              fontSize: "11px", height: "28px", border: "1px solid #999", px: 1.5, fontWeight: "bold",
              '&:hover': { bgcolor: filterType === "today" ? "#1557b0" : "#e0e0e0" }
            }}
          >
            Today
          </Button>
          <Button
            size="small"
            onClick={() => handleFilterClick("this_month")}
            sx={{
              bgcolor: filterType === "this_month" ? "#1a73e8" : "#ffffff",
              color: filterType === "this_month" ? "#fff" : "#000",
              fontSize: "11px", height: "28px", border: "1px solid #999", px: 1.5, fontWeight: "bold",
              '&:hover': { bgcolor: filterType === "this_month" ? "#1557b0" : "#e0e0e0" }
            }}
          >
            This Month View
          </Button>
          <Button
            size="small"
            onClick={() => handleFilterClick("yesterday")}
            sx={{
              bgcolor: filterType === "yesterday" ? "#1a73e8" : "#ffffff",
              color: filterType === "yesterday" ? "#fff" : "#000",
              fontSize: "11px", height: "28px", border: "1px solid #999", px: 1.5, fontWeight: "bold",
              '&:hover': { bgcolor: filterType === "yesterday" ? "#1557b0" : "#e0e0e0" }
            }}
          >
            Yesterday
          </Button>
        </Box>

        {/* line break: the totals start the second line */}
        <Box sx={{ order: 1, flexBasis: "100%", height: 0 }} />

        {/* Filter checkboxes (second line, next to the CLOSE button; see `order`) */}
        {/* the two groups sit one above the other so both fit beside CLOSE */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, alignItems: "flex-start", order: 3 }}>
          {/* Status Filter Checkboxes */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, border: "1px solid #bbb", px: 1, py: 0.3, borderRadius: "4px", bgcolor: "#fff" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("available")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "available"}
                style={{ cursor: "pointer", accentColor: "#1a73e8", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "available" ? "#1a73e8" : "#333", fontWeight: statusFilter === "available" ? "bold" : "normal", userSelect: "none" }}>Available</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("notready")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "notready"}
                style={{ cursor: "pointer", accentColor: "#d32f2f", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "notready" ? "#d32f2f" : "#333", fontWeight: statusFilter === "notready" ? "bold" : "normal", userSelect: "none" }}>Not Ready</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("checkin")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "checkin"}
                style={{ cursor: "pointer", accentColor: "#f70404", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "checkin" ? "#f70404" : "#333", fontWeight: statusFilter === "checkin" ? "bold" : "normal", userSelect: "none" }}>Check In</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("checkout")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "checkout"}
                style={{ cursor: "pointer", accentColor: "#00BD16", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "checkout" ? "#00BD16" : "#333", fontWeight: statusFilter === "checkout" ? "bold" : "normal", userSelect: "none" }}>Check Out</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("advance")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "advance"}
                style={{ cursor: "pointer", accentColor: "#ff9800", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "advance" ? "#ff9800" : "#333", fontWeight: statusFilter === "advance" ? "bold" : "normal", userSelect: "none" }}>Advance</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("balance")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "balance"}
                style={{ cursor: "pointer", accentColor: "#e91e63", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "balance" ? "#e91e63" : "#333", fontWeight: statusFilter === "balance" ? "bold" : "normal", userSelect: "none" }}>Balance</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
              onClick={() => handleStatusFilterToggle("beverages")}
            >
              <input
                type="checkbox"
                readOnly
                checked={statusFilter === "beverages"}
                style={{ cursor: "pointer", accentColor: "#00897b", width: "13px", height: "13px" }}
              />
              <Typography sx={{ fontSize: "11px", color: statusFilter === "beverages" ? "#00897b" : "#333", fontWeight: statusFilter === "beverages" ? "bold" : "normal", userSelect: "none" }}>Beverages</Typography>
            </Box>
          </Box>

          {/* Pay Mode Filter Checkboxes */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, border: "1px solid #bbb", px: 1, py: 0.3, borderRadius: "4px", bgcolor: "#fff" }}>
            {PAY_MODE_OPTIONS.map(({ key, label, color }) => {
              const checked = payModeFilter.includes(key);
              return (
                <Box key={key} sx={{ display: "flex", alignItems: "center", gap: 0.3, cursor: "pointer" }}
                  onClick={() => handlePayModeToggle(key)}
                >
                  <input
                    type="checkbox"
                    readOnly
                    checked={checked}
                    style={{ cursor: "pointer", accentColor: color, width: "13px", height: "13px" }}
                  />
                  <Typography sx={{ fontSize: "11px", color: checked ? color : "#333", fontWeight: checked ? "bold" : "normal", userSelect: "none" }}>{label}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Summary Totals & CLOSE Button (second line, under the search / date / buttons) */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, order: 2 }}>
          <Box sx={{
            display: "flex",
            alignItems: "center",
            px: 0.5,
            py: 0,
            gap: 1.8
          }}>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#d32f2f", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>BALANCE</Typography>
              <Typography sx={{ color: "#d32f2f", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.balance)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>CASH</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.cash)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>UPI</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.upi)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>CARD</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.card)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>BANK</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.bank)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>CHEQUE</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.cheque)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>CREDIT</Typography>
              <Typography sx={{ color: "#000", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.credit)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#d32f2f", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>REFUND</Typography>
              <Typography sx={{ color: "#d32f2f", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(calculatedTotals.refund)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ color: "#00897b", fontSize: "11px", fontWeight: "bold", lineHeight: 1.1 }}>BEVERAGES</Typography>
              <Typography sx={{ color: "#00897b", fontSize: "13px", fontWeight: "bold", lineHeight: 1.2 }}>{formatCurrency(summary.total_beverages || 0)}</Typography>
            </Box>
          </Box>

          <Button
            size="small"
            onClick={() => navigate("/room-master")}
            sx={{ bgcolor: "#d32f2f", color: "#fff", fontSize: "11px", height: "28px", px: 1.5, fontWeight: "bold", '&:hover': { bgcolor: '#b71c1c' } }}
          >
            CLOSE
          </Button>
        </Box>
      </Box>

      {/* ── MAIN TABLE (Matching ShiftHistory Table Design) ── */}
      <TableContainer sx={{
        bgcolor: "#ffffff !important",
        borderRadius: 0,
        boxShadow: "none",
        border: "1px solid #ddd",
        flex: 1,
        overflow: "auto",
        '&::-webkit-scrollbar': { height: '8px', width: '8px' },
        '&::-webkit-scrollbar-track': { bgcolor: '#f0f0f0' },
        '&::-webkit-scrollbar-thumb': { bgcolor: '#aaa', borderRadius: '4px' },
        '&::-webkit-scrollbar-corner': { bgcolor: '#f0f0f0' }
      }}>
        <Table stickyHeader size="small" sx={{ minWidth: "1200px", tableLayout: "auto", borderCollapse: "collapse" }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "#ffffff" }}>
              {[
                "Room Shift",
                "Room No",
                "Company Name",
                "Guest Name",
                "Booking ID",
                "Status",
                "No.Nights",
                "Gross Amount",
                "Payment",
                "Advance",
                "Pay Mode",
                "Balance",
                "Credit",
                "Refund",
                "User Name",
                "Transaction Date / Time",
              ].map((head) => (
                <TableCell
                  key={head}
                  sx={{
                    color: "#333333",
                    fontWeight: "bold",
                    fontSize: "11px",
                    border: "1px solid #ddd",
                    textAlign: "center",
                    p: "4px",
                    bgcolor: "#ffffff !important",
                    whiteSpace: "nowrap"
                  }}
                >
                  {head}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {(loading || searchLoading) ? (
              <TableRow>
                <TableCell colSpan={16} align="center" sx={{ py: 6 }}>
                  <CircularProgress size={30} sx={{ color: "#1a73e8" }} />
                  <Typography sx={{ color: "#555", mt: 1, fontSize: "12px" }}>{searchLoading ? "Searching..." : "Loading Report Data..."}</Typography>
                </TableCell>
              </TableRow>
            ) : filteredData.length > 0 ? (
              filteredData.map((row, index) => {
                const entryDetailsUpper = String(row.entry_details || row.entrey_details || row.status || "").toUpperCase();
                const pTypeStr = String(row.payment_type || row.adv_type || "").toUpperCase();
                const isReservation = entryDetailsUpper.includes("RESERVATION");
                const isCheckInRow = (entryDetailsUpper === "CHECK IN" || entryDetailsUpper === "CHECK-IN" || entryDetailsUpper === "CHECKIN" || entryDetailsUpper.startsWith("CHECK IN (") || entryDetailsUpper.startsWith("CHECKIN (") || entryDetailsUpper.startsWith("CHECK-IN (")) && !entryDetailsUpper.includes("ADVANCE") && !pTypeStr.includes("ADVANCE");
                const isSettlement = isSettlementRow(row);
                const advanceVal = (isCheckInRow || isSettlement) ? 0 : parseFloat(row.advance_amt || row.advance || row.total_adv || 0);
                // Check In (Credit): the balance moved to credit, so nothing is pending on this row
                const isCreditCheckInRow = isCheckInRow && entryDetailsUpper.includes("CREDIT");
                const balanceVal = (isReservation || isCreditCheckInRow)
                  ? 0
                  : (isCheckInRow
                    // Backend already returns 0 for credit bookings (balance moved to credit); only compute when missing
                    ? (row.balance !== undefined && row.balance !== null && row.balance !== ""
                      ? parseFloat(row.balance)
                      : Math.max(0, parseFloat(row.gross_amt || row.gross_amount || 0) - parseFloat(row.payment || row.payment_amt || 0)))
                    : (row.balance !== undefined && row.balance !== null
                      ? parseFloat(row.balance)
                      : (row.balance_amt !== undefined && row.balance_amt !== null
                        ? parseFloat(row.balance_amt)
                        : (parseFloat(row.gross_amt || row.gross_amount || 0) - parseFloat(row.advance_amt || row.advance || row.total_adv || 0) - parseFloat(row.credit || 0)))));
                const refundVal = parseFloat(row.refund || 0);

                return (
                  <TableRow
                    key={`${row.id || "row"}-${index}`}
                    hover
                    onClick={() => setSelectedRow(index)}
                    onDoubleClick={() => handleRowDoubleClick(row)}
                    title="Double click to edit user / time"
                    sx={{
                      cursor: "pointer",
                      bgcolor: selectedRow === index ? "#1a73e8 !important" : "#ffffff",
                      "&:hover": { bgcolor: selectedRow === index ? "#1a73e8 !important" : "#eef4fc !important" },
                      ...(selectedRow === index ? {
                        "& td": {
                          color: "#ffffff !important",
                          fontWeight: "bold",
                        }
                      } : {})
                    }}
                  >
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{row.room_shift || row.room_shhft || "--"}</TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                      {isReservation
                        ? "--"
                        : (row.room_no || row.room_number || "--")}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.company_name || ""}</TableCell>
                    <TableCell
                      title={isMaintenance(row) ? "MAINTENANCE" : getFormattedGuestName(row)}
                      sx={{
                        ...tableCellStyle,
                        textAlign: "left",
                        minWidth: "120px",
                        maxWidth: "180px",
                      }}
                    >
                      {isMaintenance(row) ? (
                        <span style={{
                          color: selectedRow === index ? "#ff9999" : "#d32f2f",
                          fontWeight: "bold",
                        }}>MAINTENANCE</span>
                      ) : (() => {
                        const rawName = getFormattedGuestName(row);
                        if (!rawName) return "";
                        const parts = rawName.split("/").map((s) => s.trim()).filter(Boolean);

                        if (parts.length > 1) {
                          return (
                            <Box sx={{ display: "flex", flexDirection: "column" }}>
                              <span style={{ color: selectedRow === index ? "#ffffff" : "#333333" }}>{parts[0]}</span>
                              <span style={{ color: selectedRow === index ? "#ffffff" : "#555555" }}>{parts.slice(1).join(" / ")}</span>
                            </Box>
                          );
                        }

                        return <span style={{ color: selectedRow === index ? "#ffffff" : "#333333" }}>{rawName}</span>;
                      })()}
                    </TableCell>
                    <TableCell
                      title={row.booking_id || ""}
                      sx={{
                        ...tableCellStyle,
                        textAlign: "left",
                        minWidth: "130px",
                        maxWidth: "200px",
                      }}
                    >
                      {row.booking_id || "-"}
                    </TableCell>
                    <TableCell sx={{
                      ...tableCellStyle,
                      textAlign: "left",
                      color: selectedRow === index ? "#ffffff !important" : "inherit",
                    }}>
                      {renderStatusContent(
                        isMaintenance(row)
                          ? (() => {
                              const raw = String(row.entry_details || row.entrey_details || row.status || "");
                              const match = raw.match(/^maintenance\s*\((.+)\)$/i);
                              return match ? match[1].trim() : raw;
                            })()
                          : (row.entry_details || row.entrey_details || row.status),
                        selectedRow === index
                      )}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                      {String(row.entry_details || row.entrey_details || row.status || "").toUpperCase().includes("ROOM BLOCK") ||
                        String(row.entry_details || row.entrey_details || row.status || "").toUpperCase().includes("MAINTENANCE") ||
                        (row.id && (String(row.id).startsWith("MNT-") || String(row.id).startsWith("RMS-")))
                        ? "-"
                        : (row.no_of_nights || row.nights || 1)}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.gross_amt || row.gross_amount)}</TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.payment || row.payment_amt)}</TableCell>
                    <TableCell sx={{
                      ...tableCellStyle,
                      textAlign: "right",
                      color: selectedRow === index ? "#ffffff !important" : (advanceVal > 0 ? "#d32f2f !important" : "inherit")
                    }}>
                      {isSettlement ? "" : formatCurrency(advanceVal)}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                      {(() => {
                        if (isSettlement) return "";
                        const payAmt = parseFloat(row.payment || row.payment_amt || 0);
                        const creditAmt = parseFloat(row.credit || 0);
                        if (payAmt === 0 && advanceVal === 0 && creditAmt === 0) return "";
                        return (row.pay_mode || row.payment_mode || "").toUpperCase();
                      })()}
                    </TableCell>
                    <TableCell sx={{
                      ...tableCellStyle,
                      textAlign: "right",
                      color: selectedRow === index ? "#ffffff !important" : (balanceVal > 0 ? "#d32f2f !important" : "inherit")
                    }}>
                      {formatCurrency(balanceVal)}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.credit)}</TableCell>
                    <TableCell sx={{
                      ...tableCellStyle,
                      textAlign: "right",
                      color: selectedRow === index ? "#ffffff !important" : (refundVal > 0 ? "#d32f2f !important" : "inherit")
                    }}>
                      {formatCurrency(refundVal)}
                    </TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{String(row.user_name || "").toUpperCase()}</TableCell>
                    <TableCell sx={{ ...tableCellStyle, textAlign: "center", whiteSpace: "nowrap" }}>{formatDateTimeWithSeconds(row)}</TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={16} align="center" sx={{ py: 4, color: "#555", fontSize: "12px" }}>
                  No user entry records found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Edit record dialog: app design (teal header, dark card, labels on top) with animated buttons */}
      <Dialog
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        fullWidth
        PaperProps={{
          sx: {
            maxWidth: 680, bgcolor: "#0f172a", border: "1px solid #2b3e64", borderRadius: "8px", overflow: "hidden",
            boxShadow: "0 20px 50px rgba(0,0,0,0.6)",
            animation: "udwDlgIn 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2)",
            "@keyframes udwDlgIn": {
              from: { opacity: 0, transform: "translateY(-18px) scale(0.96)" },
              to: { opacity: 1, transform: "translateY(0) scale(1)" },
            },
          },
        }}
      >
        <DialogTitle sx={{
          bgcolor: "#0d9488", color: "#ffffff", fontWeight: "bold", fontSize: "14px", letterSpacing: "0.5px",
          textTransform: "uppercase", py: 1.5, px: 2.5, borderBottom: "1px solid #2b3e64",
        }}>
          Edit Record
        </DialogTitle>
        <DialogContent sx={{ pt: "20px !important", pb: 2.5, px: 2.5, bgcolor: "#0f172a" }}>
          {(() => {
            const lbl = { color: "#94a3b8", fontSize: "11px", fontWeight: 600, mb: "4px", whiteSpace: "nowrap" };
            const fieldSx = {
              bgcolor: "#070e1a", borderRadius: "4px", color: "#ffffff",
              transition: "box-shadow 0.2s ease, border-color 0.2s ease",
              "& .MuiOutlinedInput-notchedOutline": { border: "1px solid #2b3e64 !important" },
              "&:hover .MuiOutlinedInput-notchedOutline": { border: "1px solid #3b82f6 !important" },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": { border: "1px solid #0d9488 !important" },
              "&.Mui-focused": { boxShadow: "0 0 0 3px rgba(13,148,136,0.25)" },
              "& .MuiInputBase-input, & .MuiSelect-select": { color: "#ffffff !important", fontSize: "13px !important", fontWeight: "bold", py: "8px !important" },
              "& .MuiSvgIcon-root": { color: "#94a3b8" },
              "& input::-webkit-calendar-picker-indicator": { filter: "invert(1)", cursor: "pointer" },
            };
            const menuProps = { PaperProps: { sx: { bgcolor: "#0e1729", color: "#ffffff", maxHeight: 240 } } };

            // Date and time picked separately (time as Hour : Minute : Second AM/PM);
            // the saved value stays "YYYY-MM-DDTHH:mm:ss"
            const tx = dayjs(editForm.transaction_time);
            const parts = tx.isValid()
              ? { date: tx.format("YYYY-MM-DD"), hh: tx.format("hh"), mm: tx.format("mm"), ampm: tx.format("A"), ss: tx.format("ss") }
              : { date: dayjs().format("YYYY-MM-DD"), hh: "12", mm: "00", ampm: "AM", ss: "00" };
            const setPart = (patch) => {
              const p = { ...parts, ...patch };
              if (!p.date) return;
              const h24 = (parseInt(p.hh, 10) % 12) + (p.ampm === "PM" ? 12 : 0);
              setEditForm((prev) => ({ ...prev, transaction_time: `${p.date}T${String(h24).padStart(2, "0")}:${p.mm}:${p.ss}` }));
            };
            const timeSelect = (label, value, options, key) => (
              <Box sx={{ minWidth: key === "ampm" ? 72 : 62 }}>
                <Typography sx={lbl}>{label}</Typography>
                <Select size="small" fullWidth value={value} onChange={(e) => setPart({ [key]: e.target.value })} sx={fieldSx} MenuProps={menuProps}>
                  {options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                </Select>
              </Box>
            );
            const colon = <Typography sx={{ color: "#0d9488", fontWeight: "bold", fontSize: "16px", pb: "8px" }}>:</Typography>;

            return (
              <Box sx={{ display: "flex", flexWrap: { xs: "wrap", sm: "nowrap" }, alignItems: "flex-end", gap: 1.5 }}>
                <Box sx={{ flex: { xs: "1 1 40%", sm: "0 0 140px" }, minWidth: 0 }}>
                  <Typography sx={lbl}>User Name</Typography>
                  <Select
                    size="small" fullWidth
                    value={editForm.user_name || ""}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, user_name: e.target.value }))}
                    sx={fieldSx} MenuProps={menuProps}
                  >
                    {[...new Set([
                      ...(editForm.user_name ? [editForm.user_name] : []),
                      ...usersList.filter((u) => u && u !== "ALL").map((u) => String(u).toUpperCase()),
                    ])].map((uname) => (
                      <MenuItem key={uname} value={uname}>{uname}</MenuItem>
                    ))}
                  </Select>
                </Box>
                <Box sx={{ flex: { xs: "1 1 50%", sm: "0 0 160px" }, minWidth: 0 }}>
                  <Typography sx={lbl}>Transaction Date</Typography>
                  <TextField
                    type="date" size="small" fullWidth
                    value={parts.date}
                    onChange={(e) => setPart({ date: e.target.value })}
                    sx={{ "& .MuiOutlinedInput-root": fieldSx }}
                  />
                </Box>
                <Box sx={{ display: "flex", alignItems: "flex-end", gap: 0.5, flex: { xs: "1 1 100%", sm: "0 0 auto" } }}>
                  {timeSelect("Hour", parts.hh, Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")), "hh")}
                  {colon}
                  {timeSelect("Min", parts.mm, Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")), "mm")}
                  {colon}
                  {timeSelect("Sec", parts.ss, Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")), "ss")}
                  <Box sx={{ ml: 0.5 }}>{timeSelect("AM/PM", parts.ampm, ["AM", "PM"], "ampm")}</Box>
                </Box>
              </Box>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{
          p: 2, px: 2.5, justifyContent: "flex-end", gap: 1.5, bgcolor: "#0b1220", borderTop: "1px solid #2b3e64",
        }}>
          {/* DELETE hidden for now (handleDeleteRecord is kept; change false to editForm.can_delete to show it again) */}
          {false && editForm.can_delete && (
            <Button onClick={handleDeleteRecord} disabled={submitting} sx={{ ...dlgBtn("#ff3b3b"), mr: "auto" }}>
              DELETE
            </Button>
          )}
          {/* same glass buttons (moving shine, press-down) as the Reservation page */}
          <Button onClick={() => setEditModalOpen(false)} disabled={submitting} sx={dlgBtn("#00d7d7")}>
            CLOSE
          </Button>
          <Button onClick={handleUpdateRecord} disabled={submitting} sx={dlgBtn("#00be0d")}>
            {submitting ? <CircularProgress size={16} sx={{ color: "#fff" }} /> : "UPDATE"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
