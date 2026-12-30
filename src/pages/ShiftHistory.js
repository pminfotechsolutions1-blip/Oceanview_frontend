import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Collapse,
  Grid,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import { safeNum, getShiftRowValues, getShiftRowRoomNo } from "../utils/shiftRowValues";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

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
  whiteSpace: "normal",
  wordBreak: "break-word",
  py: 0.5,
  px: 0.5,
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

const renderStatusContent = (rawStatus) => {
  if (!rawStatus) return "";
  const formattedStr = toTitleCase(String(rawStatus).trim());

  const bracketIndex = formattedStr.indexOf("(");
  // Beverages (Item XN): bracket in red, only the "X" in black
  const bev = formattedStr.match(/^((?:Pending )?Beverages )(\(.*)( X)(\d+\))$/i);
  if (bev) {
    return (
      <span style={{ color: "#333333", fontWeight: "normal" }}>
        <span>{bev[1]}</span>
        <span style={{ color: "#d32f2f" }}>{bev[2]}</span>
        <span>{bev[3].toLowerCase()}&nbsp;</span>
        <span style={{ color: "#d32f2f" }}>{bev[4]}</span>
      </span>
    );
  }
  if (bracketIndex !== -1) {
    const mainText = formattedStr.substring(0, bracketIndex);
    const bracketText = formattedStr.substring(bracketIndex);
    return (
      <span style={{ color: "#333333", fontWeight: "normal" }}>
        <span>{mainText}</span>
        <span style={{ color: "#d32f2f", fontWeight: "normal" }}>{bracketText}</span>
      </span>
    );
  }

  return <span style={{ color: "#333333", fontWeight: "normal" }}>{formattedStr}</span>;
};

export default function ShiftHistory() {
  const role = (localStorage.getItem("role") || "").toLowerCase();
  const isAdminOrSuperAdmin = role === "admin" || role === "superadmin" || role === "super admin";
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState({});
  const [fetchingId, setFetchingId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState(null); // null | "checkin" | "checkout" | "advance" | "credit" | "balance"

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [currentShiftId, setCurrentShiftId] = useState(null);
  const [editForm, setEditForm] = useState({
    unique_key: "",
    user_name: "",
    transaction_time: "",
    guest_name: "",
    room_number: "",
    company_name: "",
    amount: "",
    pay_mode: "CASH",
  });
  const [submitting, setSubmitting] = useState(false);
  const [userList, setUserList] = useState(["RAMESH", "SESHU", "VAMSI", "BHAVANA", "PRABHU", "RAJESH"]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.get("api/users");
        const resData = response.data?.data || response.data;
        if (Array.isArray(resData)) {
          const names = resData.map(u => (u.username || u.name || u.user_name || String(u)).toUpperCase()).filter(Boolean);
          const defaultNames = ["RAMESH", "SESHU", "VAMSI", "BHAVANA", "PRABHU", "RAJESH"];
          setUserList([...new Set([...names, ...defaultNames])]);
        }
      } catch (err) {
        console.error("Error fetching users:", err);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await api.get("api/shifts/history");
        const resData = response.data?.data || response.data;
        const role = (localStorage.getItem("role") || "").toLowerCase();
        const isAdminOrSuperAdmin = role === "admin" || role === "superadmin" || role === "super admin";
        if (resData && Array.isArray(resData)) {
          setData(isAdminOrSuperAdmin ? resData : resData.slice(0, 2));
        } else if (resData && resData.data) {
          setData(isAdminOrSuperAdmin ? resData.data : resData.data.slice(0, 2));
        }
      } catch (err) {
        console.error("Error fetching shift history:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const fetchShiftDetails = async (id, force = false, filter = statusFilter) => {
    if (details[id] && !force && !filter) return;
    setFetchingId(id);
    try {
      let url = `api/shifts/${id}/details`;
      if (filter) {
        url += `?status=${encodeURIComponent(filter)}`;
      }
      const response = await api.get(url);
      setDetails((prev) => ({ ...prev, [id]: response.data }));
    } catch (err) {
      console.error("Error fetching shift details:", err);
    } finally {
      setFetchingId(null);
    }
  };

  const handleStatusFilterToggle = (targetStatus) => {
    const nextStatus = statusFilter === targetStatus ? null : targetStatus;
    setStatusFilter(nextStatus);

    if (nextStatus) {
      api.get(`api/shifts/current-totals?status=${encodeURIComponent(nextStatus)}`).catch(() => {});
    }
    if (openId) {
      fetchShiftDetails(openId, true, nextStatus);
    }
  };

  const handleRowDoubleClick = (tr, shiftId) => {
    // only admin / super admin may edit a shift record; a "user" double click does nothing
    if (!isAdminOrSuperAdmin && role !== "super_admin") return;
    const explicitPay = safeNum(tr.cash) + safeNum(tr.upi) + safeNum(tr.card) + safeNum(tr.bank) + safeNum(tr.cheque);
    const payment = explicitPay > 0 ? explicitPay : safeNum(tr.advance_amt);
    const isReservationUpdateAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE";
    const isReservationAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE";
    const gross = safeNum(tr.total_gross || tr.total_charges || tr.gross_amount || tr.old_amount || 0);

    const amt = payment > 0 ? payment : gross;
    const rawTime = tr.created_at || tr.transaction_time || tr.action_time || dayjs().format();
    const formattedTime = dayjs(rawTime).isValid()
      ? dayjs(rawTime).format("YYYY-MM-DDTHH:mm:ss")
      : dayjs().format("YYYY-MM-DDTHH:mm:ss");

    setEditForm({
      unique_key: tr.unique_key || (tr.id ? `DAY_TX_${tr.id}` : ""),
      user_name: tr.tariff_by || tr.user_name || "",
      transaction_time: formattedTime,
      guest_name: tr.check_in_guest_name || tr.guest_name || "",
      room_number: tr.room_number || "",
      company_name: tr.company_name || "",
      amount: amt,
      pay_mode: tr.old_pay_mode || tr.pay_mode || "CASH",
    });
    setCurrentShiftId(shiftId);
    setEditModalOpen(true);
  };

  const handleUpdateRecord = async () => {
    if (!editForm.unique_key) {
      toast.error("Unique key is missing");
      return;
    }
    setSubmitting(true);
    try {
      const apiTime = editForm.transaction_time
        ? dayjs(editForm.transaction_time).format("YYYY-MM-DD HH:mm:ss")
        : dayjs().format("YYYY-MM-DD HH:mm:ss");

      // Send only what the dialog edits (user + time). Sending amount/pay_mode/guest etc. overwrote the
      // record with derived display values (e.g. check-in total_gross replaced by the payment amount).
      const payload = {
        unique_key: editForm.unique_key,
        user_name: editForm.user_name,
        transaction_time: apiTime,
      };
      const res = await api.post("api/shifts/records/update", payload);
      toast.success(res.data?.message || "Record updated successfully!");
      setEditModalOpen(false);
      if (currentShiftId) {
        fetchShiftDetails(currentShiftId, true);
      }
    } catch (err) {
      console.error("Error updating record:", err);
      toast.error(err.response?.data?.message || "Failed to update record");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async () => {
    if (!editForm.unique_key) {
      toast.error("Unique key is missing");
      return;
    }
    if (!await appConfirm("Are you sure you want to delete this record?")) {
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        unique_key: editForm.unique_key,
      };
      const res = await api.post("api/shifts/records/delete", payload);
      toast.success(res.data?.message || "Record deleted successfully!");
      setEditModalOpen(false);
      if (currentShiftId) {
        fetchShiftDetails(currentShiftId, true);
      }
    } catch (err) {
      console.error("Error deleting record:", err);
      toast.error(err.response?.data?.message || "Failed to delete record");
    } finally {
      setSubmitting(false);
    }
  };

  const renderDetails = (shiftId) => {
    const detail = details[shiftId];
    if (fetchingId === shiftId) {
      return (
        <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
          <CircularProgress size={24} />
        </Box>
      );
    }
    if (!detail) return null;

    const { summary, transactions, shift } = detail;

    const isClosed = (shift?.status || "").toLowerCase() === "closed" || Boolean(shift?.end_time);
    const userLabel = isClosed ? "Shift Closing User" : "Shift Opening User";

    return (
      <Box sx={{ width: "100%", overflowX: "auto" }}>
        {/* Header Summary (Matching original design) */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-start",
            bgcolor: "#f8f9fa",
            color: "#333",
            p: 1,
            borderRadius: 0,
            border: "1px solid #ddd",
            mb: 1,
            flexWrap: "wrap",
            gap: 4,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
            <Box sx={{ fontWeight: "bold", fontSize: "13px" }}>
              {dayjs(shift.updated_at || shift.start_time).format("DD/MM/YYYY hh:mm A")} | {userLabel} : {shift.user_name}
            </Box>
            <TextField
              size="small"
              placeholder="SEARCH BOOKING ID..."
              variant="outlined"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{
                width: "170px",
                "& .MuiInputBase-input": {
                  fontSize: "12px",
                  p: "4px 8px",
                  color: "#000 !important",
                  WebkitTextFillColor: "#000 !important",
                },
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#000",
                },
                "&:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#000",
                },
                "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#000",
                },
                bgcolor: "white",
                borderRadius: "4px"
              }}
            />

            {/* Status Filter Checkboxes */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, border: "1px solid #bbb", px: 1, py: 0.3, borderRadius: "4px", bgcolor: "#fff" }}>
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
                onClick={() => handleStatusFilterToggle("credit")}
              >
                <input
                  type="checkbox"
                  readOnly
                  checked={statusFilter === "credit"}
                  style={{ cursor: "pointer", accentColor: "#9c27b0", width: "13px", height: "13px" }}
                />
                <Typography sx={{ fontSize: "11px", color: statusFilter === "credit" ? "#9c27b0" : "#333", fontWeight: statusFilter === "credit" ? "bold" : "normal", userSelect: "none" }}>Credit</Typography>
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
          </Box>
          <Box sx={{ display: "flex", gap: 3 }}>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#f44336" }}>BALANCE</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold", color: "#f44336" }}>{safeNum(summary.expected_balance).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>CASH</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_cash).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>UPI</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_upi).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>CARD</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_card).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>BANK</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_bank).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>CHEQUE</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_cheque).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>CREDIT</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold" }}>{safeNum(summary.expected_credit).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#666" }}>REFUND</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold", color: "#ff6262" }}>{safeNum(summary.expected_refund).toFixed(2)}</Typography>
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#00897b" }}>BEVERAGES</Typography>
              <Typography sx={{ fontSize: "13px", fontWeight: "bold", color: "#00897b" }}>{safeNum(summary.expected_beverages).toFixed(2)}</Typography>
            </Box>
          </Box>
        </Box>

        {/* Transactions Table */}
        <TableContainer component={Paper} sx={{ bgcolor: "white", borderRadius: 0, boxShadow: "none", border: "1px solid #ddd" }}>
          <Table size="small" sx={{ minWidth: "1300px" }}>
            <TableHead>
              <TableRow sx={{ bgcolor: "white" }}>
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
                    sx={tableHeaderStyle}
                  >
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {[...transactions]
                .sort((a, b) => new Date(b.created_at || b.action_time || 0) - new Date(a.created_at || a.action_time || 0))
                .filter((tr) => {
                  const matchesSearch = !searchTerm ||
                    tr.booking_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    tr.check_in_guest_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    tr.guest_name?.toLowerCase().includes(searchTerm.toLowerCase());

                  if (!matchesSearch) return false;
                  if (!statusFilter) return true;

                  const statusUpper = ((tr.payment_type || tr.status || "")).toUpperCase();
                  const pTypeStr = (tr.payment_type || tr.status || tr.adv_type || "").toUpperCase();
                  const isReservationUpdateAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE";
                  const isReservationAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE";
                  const isAdvanceTx = pTypeStr.includes("ADVANCE") || isReservationUpdateAdvanceRow || isReservationAdvanceRow;
                  const isPureCheckInRow = (statusUpper === "CHECK IN" || statusUpper === "CHECK-IN" || statusUpper === "CHECKIN" || statusUpper.startsWith("CHECK IN (") || statusUpper.startsWith("CHECKIN (") || statusUpper.startsWith("CHECK-IN (")) && !pTypeStr.includes("ADVANCE");
                  const isCredit = tr.old_pay_mode?.toUpperCase() === "CREDIT" || tr.is_credit || statusUpper.includes("(CREDIT)");

                  const explicitPay = safeNum(tr.cash) + safeNum(tr.upi) + safeNum(tr.card) + safeNum(tr.bank) + safeNum(tr.cheque);
                  const singlePay = explicitPay > 0 ? explicitPay : safeNum(tr.old_amount);
                  const gross = safeNum(tr.total_gross || tr.total_charges || tr.gross_amount || tr.old_amount || 0);
                  const payment = isCredit ? 0 : (isAdvanceTx ? singlePay : (explicitPay > 0 ? explicitPay : safeNum(tr.payment || tr.payment_amt || tr.old_amount || 0)));
                  const backendBalRaw = (tr.balance_amt !== undefined && tr.balance_amt !== null && tr.balance_amt !== "") ? tr.balance_amt
                    : ((tr.balance !== undefined && tr.balance !== null && tr.balance !== "") ? tr.balance : null);
                  // Check In row uses the backend's live balance (as displayed in the table)
                  const balanceVal = isAdvanceTx ? 0 : (isPureCheckInRow ? (isCredit ? 0 : (backendBalRaw !== null ? Math.max(0, safeNum(backendBalRaw)) : Math.max(0, gross - payment))) : safeNum(tr.balance_amt !== undefined && tr.balance_amt !== null ? tr.balance_amt : gross - payment));

                  if (statusFilter === "checkin") {
                    // Every check-in related row (Check In, Low Price, Early Checkin...) except Check In (Credit)
                    const isCheckInRelated = statusUpper.includes("CHECK IN") || statusUpper.includes("CHECKIN") || statusUpper.includes("CHECK-IN");
                    return isCheckInRelated && !statusUpper.includes("CREDIT") && !statusUpper.includes("UPDATE") && !statusUpper.includes("CONTINUE");
                  } else if (statusFilter === "checkout") {
                    return statusUpper.includes("CHECK OUT") || statusUpper.includes("CHECKOUT");
                  } else if (statusFilter === "advance") {
                    return isAdvanceTx;
                  } else if (statusFilter === "credit") {
                    // Only rows with a credit amount; Check In (Credit) labels carry no credit
                    return safeNum(tr.credit) > 0;
                  } else if (statusFilter === "balance") {
                    return balanceVal > 0;
                  } else if (statusFilter === "beverages") {
                    return String(tr.id || "").startsWith("STK-");
                  }

                  return true;
                })
                .map((tr, idx) => {
                  const rowValues = getShiftRowValues(tr);
                  const { rowGross, rowPayment, rowAdvance, rowBalance, displayPayMode } = rowValues;
                  return (
                    <TableRow
                      key={tr.unique_key || tr.id || idx}
                      onDoubleClick={() => handleRowDoubleClick(tr, shiftId)}
                      title="Double click to edit or delete record"
                      sx={{
                        cursor: "pointer",
                        "&:hover": { bgcolor: "#eef4fc !important" }
                      }}
                    >
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{tr.shifted_from || "--"}</TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                        {getShiftRowRoomNo(tr, rowValues)}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{tr.company_name}</TableCell>
                      <TableCell sx={{
                        ...tableCellStyle,
                        textAlign: "left",
                        color: (tr.adv_type || "").toUpperCase() === "MAINTENANCE"
                          ? ((tr.status || "").toUpperCase().includes("CLEARED") ? "#2e7d32" : "#d32f2f")
                          : "#333",
                        fontWeight: (tr.adv_type || "").toUpperCase() === "MAINTENANCE" ? "bold" : "normal"
                      }}>
                        {(tr.adv_type || "").toUpperCase() === "MAINTENANCE" ? (tr.status || "").toUpperCase() : (tr.check_in_guest_name || tr.guest_name)}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{tr.booking_id}</TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>
                        {renderStatusContent(
                          ((tr.payment_type || tr.status || "").toUpperCase() === "REFUND"
                            ? `Refund (${(tr.pay_mode || tr.old_pay_mode || tr.bank || "CASH").toUpperCase()})`
                            : (tr.payment_type || tr.status || "")) + (tr.issue_type ? ` / ${tr.issue_type}` : "")
                        )}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                        {tr.no_of_nights !== undefined && tr.no_of_nights !== null && tr.no_of_nights !== "" ? tr.no_of_nights : 1}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{safeNum(rowGross).toFixed(2)}</TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{safeNum(rowPayment).toFixed(2)}</TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: rowAdvance > 0 ? "#d32f2f" : "#333" }}>
                        {safeNum(rowAdvance).toFixed(2)}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{displayPayMode}</TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: rowBalance > 0 ? "#d32f2f" : "#333" }}>
                        {rowBalance >= 0 ? safeNum(rowBalance).toFixed(2) : ""}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>
                        {safeNum(tr.credit).toFixed(2)}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: safeNum(tr.refund) > 0 ? "red" : "#333" }}>
                        {safeNum(tr.refund) > 0 ? safeNum(tr.refund).toFixed(2) : ""}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>
                        {(() => {
                          const tariffBy = tr.tariff_by;
                          const userName = tr.user_name;
                          const primary = tariffBy || userName || shift.user_name;
                          if (tariffBy && userName && tariffBy.toUpperCase() !== userName.toUpperCase()) {
                            return (
                              <>
                                <span style={{ color: '#d32f2f', fontWeight: 'bold' }}>{tariffBy}</span><br />
                                <span style={{ color: '#888', fontSize: '9px' }}>(Shift: {userName})</span>
                              </>
                            );
                          }
                          return primary;
                        })()}
                      </TableCell>
                      <TableCell sx={{ ...tableCellStyle, textAlign: "center", whiteSpace: "nowrap" }}>
                        {tr.created_at ? dayjs(tr.created_at).format("DD-MM-YYYY hh:mm:ss A") : (tr.entry_date_time || "--")}
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Handover Details (if any) */}
        {shift.handover && (
          <Box sx={{ mt: 2, p: 1, bgcolor: "rgba(0,0,0,0.05)", borderRadius: "4px", border: "1px dashed #ccc" }}>
            <Typography variant="caption" sx={{ fontWeight: "bold", color: "#555" }}>
              HANDOVER NOTES:
            </Typography>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12} sm={4}>
                <Typography sx={{ fontSize: "11px", color: "#333" }}>
                  Handed to: <strong>{shift.handover.handed_over_to}</strong>
                </Typography>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography sx={{ fontSize: "11px", color: "#333" }}>
                  Difference: <strong>₹{shift.handover.difference_amount}</strong>
                </Typography>
              </Grid>
              {shift.handover.notes && (
                <Grid item xs={12}>
                  <Typography sx={{ fontSize: "11px", color: "#333" }}>Notes: {shift.handover.notes}</Typography>
                </Grid>
              )}
            </Grid>
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Box sx={{ p: 0, color: "white", width: "100%" }}>
      <Typography variant="h5" sx={{ mb: 2, p: 1, fontWeight: "bold", color: "#8AAADE" }}>
        USER SHIFT PAYMENT HISTORY
      </Typography>

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 10 }}>
          <CircularProgress />
        </Box>
      ) : data.length === 0 ? (
        <Typography sx={{ textAlign: "center", mt: 10, color: "#b0b8c4" }}>No shift history found.</Typography>
      ) : (
        <TableContainer component={Paper} sx={{ bgcolor: "#1a2236", borderRadius: 0, boxShadow: "none", overflow: "auto" }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                {["SHIFT ID", "USER NAME", "START TIME", "END TIME", "STATUS", "DETAILS"].map((head) => (
                  <TableCell key={head} sx={{ color: "#7BA8D5", fontWeight: "bold", bgcolor: "#203759", borderBottom: "1px solid rgba(255,255,255,0.1)", py: 0.5, px: 1, fontSize: "12px" }}>
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((shift) => {
                const isExpanded = fetchingId === shift.id || details[shift.id];
                const isOpen = openId === shift.id;

                return (
                  <React.Fragment key={shift.id}>
                    <TableRow
                      sx={{
                        "&:hover": { bgcolor: "rgba(255,255,255,0.05)" },
                        cursor: "pointer",
                        "& > *": { borderBottom: "unset" },
                      }}
                      onClick={() => {
                        const nextOpen = openId === shift.id ? null : shift.id;
                        setOpenId(nextOpen);
                        if (nextOpen) fetchShiftDetails(shift.id);
                      }}
                    >
                      <TableCell sx={{ color: "white", py: 0.5, px: 1, fontSize: "12px" }}>{shift.id}</TableCell>
                      <TableCell sx={{ color: "white", py: 0.5, px: 1, fontSize: "12px" }}>{shift.user_name}</TableCell>
                      <TableCell sx={{ color: "white", py: 0.5, px: 1, fontSize: "12px" }}>{dayjs(shift.start_time).format("DD-MM-YYYY HH:mm")}</TableCell>
                      <TableCell sx={{ color: "white", py: 0.5, px: 1, fontSize: "12px" }}>
                        {shift.end_time ? dayjs(shift.end_time).format("DD-MM-YYYY HH:mm") : "Active"}
                      </TableCell>
                      <TableCell sx={{ color: shift.status === "Closed" ? "#00B050" : "#ffa500", fontWeight: "bold", py: 0.5, px: 1, fontSize: "12px" }}>
                        {shift.status}
                      </TableCell>
                      <TableCell sx={{ color: "white", py: 0.5, px: 1, fontSize: "12px" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "#ffa500" }}>
                          <Typography sx={{ fontSize: "12px", fontWeight: "bold" }}>
                            {isOpen ? "Hide Details" : "View Details"}
                          </Typography>
                          {isOpen ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                        </Box>
                      </TableCell>
                    </TableRow>

                    <TableRow>
                      <TableCell colSpan={6} sx={{ p: 0, border: 0 }}>
                        <Collapse in={isOpen} timeout="auto" unmountOnExit>
                          <Paper
                            elevation={0}
                            sx={{
                              my: 0.5,
                              mx: 0,
                              p: 0,
                              bgcolor: "#fff",
                              color: "#333",
                              borderRadius: 0,
                              boxShadow: "none",
                              overflow: "hidden"
                            }}
                          >
                            {renderDetails(shift.id)}
                          </Paper>
                        </Collapse>
                      </TableCell>
                    </TableRow>
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Edit / Delete Record Modal */}
      <Dialog open={editModalOpen} onClose={() => setEditModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ bgcolor: "#16243e", color: "#ffffff", fontWeight: "bold", borderBottom: "1.5px solid #ffffff", py: 1.5, px: 2.5 }}>
          Edit Shift Record
        </DialogTitle>
        <DialogContent sx={{ pt: 3, pb: 2, bgcolor: "#0e1729" }}>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <FormControl fullWidth size="small" variant="outlined">
                <InputLabel id="user-name-select-label">User Name</InputLabel>
                <Select
                  labelId="user-name-select-label"
                  label="User Name"
                  value={editForm.user_name ? editForm.user_name.toUpperCase() : ""}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, user_name: e.target.value }))}
                >
                  {[...new Set([
                    ...(editForm.user_name ? [editForm.user_name.toUpperCase()] : []),
                    ...userList
                  ])].filter(Boolean).map((uname) => (
                    <MenuItem key={uname} value={uname}>
                      {uname}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Transaction Time"
                type="datetime-local"
                value={editForm.transaction_time}
                onChange={(e) => setEditForm((prev) => ({ ...prev, transaction_time: e.target.value }))}
                fullWidth
                size="small"
                variant="outlined"
                InputLabelProps={{ shrink: true }}
                inputProps={{ step: 1 }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2, justifyContent: "flex-end", gap: 1.5, bgcolor: "#16243e", borderTop: "1.5px solid #ffffff" }}>
          <Button
            onClick={() => setEditModalOpen(false)}
            disabled={submitting}
            sx={{
              color: "#ffffff",
              border: "1px solid #ffffff",
              px: 2.5,
              fontWeight: "bold",
              '&:hover': { bgcolor: "rgba(255, 255, 255, 0.1)" }
            }}
          >
            CLOSE
          </Button>
          <Button
            variant="contained"
            onClick={handleUpdateRecord}
            disabled={submitting}
            sx={{
              bgcolor: "#1a73e8",
              color: "#ffffff",
              fontWeight: "bold",
              border: "1px solid #ffffff",
              px: 2.5,
              '&:hover': { bgcolor: "#1557b0" }
            }}
          >
            UPDATE
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
