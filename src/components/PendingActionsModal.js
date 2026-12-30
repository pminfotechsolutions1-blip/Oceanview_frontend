import React, { useState, useEffect } from "react";
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  IconButton,
  Box,
  CircularProgress,
  Button,
  Divider
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import LockIcon from '@mui/icons-material/Lock';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import API from "../API/API";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

export default function PendingActionsModal({ open, onClose }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ pending_checkins: [], pending_checkouts: [], pending_balances: [], pending_amounts: [] });
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const stored = localStorage.getItem("user");
        if (stored) {
          try { setCurrentUser(JSON.parse(stored)); } catch (e) {}
        }
        const res = await api.get("api/current-user");
        const userData = res?.data?.user || res?.data;
        if (userData) {
          setCurrentUser(userData);
          if (userData.role) {
            localStorage.setItem("role", userData.role.toLowerCase());
          }
        }
      } catch (e) {}
    };
    fetchUser();
  }, []);

  // Determine user role reliably from API response, localStorage role, or user object in localStorage
  const getUserRole = () => {
    let r = (currentUser?.role || currentUser?.user_type || localStorage.getItem("role") || "").toLowerCase();
    if (!r) {
      try {
        const u = JSON.parse(localStorage.getItem("user") || "{}");
        r = (u.role || u.user_type || "").toLowerCase();
      } catch (e) {}
    }
    return r;
  };

  const role = getUserRole();
  const isAdmin = role === "admin" || role === "superadmin";

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/reports/pending-actions`);
      setData(res.data || res || { pending_checkins: [], pending_checkouts: [], pending_balances: [], pending_amounts: [] });
    } catch (error) {
      console.error("Failed to fetch pending actions", error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkPending = async (item) => {
    try {
      setLoading(true);
      await api.post("api/reports/mark-pending-amount", {
        original_id: String(item.id || item.original_id || ""),
        room_number: String(item.room_number || ""),
        company_name: String(item.company_name || ""),
        booking_id: String(item.booking_id || ""),
        guest_name: String(item.guest_name || item.check_in_guest_name || ""),
        status: String(item.status || ""),
        bill_amt: parseFloat(item.bill_amt || item.total || 0),
        pay: parseFloat(item.pay || 0),
        total_balance: parseFloat(item.total_balance || item.balance || 0),
        type: item.type || "balance"
      });
      fetchData(); // Refresh the data to remove the pending item
    } catch (e) {
      console.error("Failed to mark pending amount", e);
    } finally {
      setLoading(false);
    }
  };

  // Resolves the correct check-in ID for a pending balance item.
  // item.id is the report row ID (not the check-in ID) — using it directly causes
  // wrong room to open (e.g. Room 202 → opens Room 103's checkout).
  // We first try item.check_in_id, then do a live room lookup by room_number.
  const handleCreditNavigate = async (item) => {
    let targetCheckinId = item.check_in_id;

    if (!targetCheckinId) {
      try {
        // Look up the currently active check-in for this room
        const res = await api.get(`api/room-masters/current-guest?room_number=${encodeURIComponent(item.room_number)}`);
        const guestData = res?.data?.data || res?.data;
        if (guestData && (guestData.check_in_id || guestData.id)) {
          targetCheckinId = guestData.check_in_id || guestData.id;
        }
      } catch (e) {
        console.error("Failed to resolve check-in ID for room", item.room_number, e);
      }
    }

    if (!targetCheckinId) {
      // Last resort: try fetching check-ins filtered by booking_id
      try {
        const res = await api.get(`api/check-ins?booking_id=${encodeURIComponent(item.booking_id || '')}`);
        const list = res?.data?.data || res?.data || [];
        const found = Array.isArray(list)
          ? list.find(c => String(c.room_number) === String(item.room_number) && (c.status || '').toUpperCase().includes('CHECKED-IN'))
          : null;
        if (found) targetCheckinId = found.id;
      } catch (e) {
        console.error("Booking-ID fallback failed", e);
      }
    }

    if (!targetCheckinId) {
      alert(`Could not find the active Check-In record for Room ${item.room_number}. Please refresh and try again.`);
      return;
    }

    handleClose();
    navigate(`/checkout-form/${targetCheckinId}`, { state: { initialData: item } });
  };

  const handleDeletePendingAmount = async (id) => {
    try {
      setLoading(true);
      await api.delete(`api/reports/pending-amounts/${id}`);
      fetchData(); // Refresh list after deletion
    } catch (e) {
      console.error("Failed to delete pending amount", e);
    } finally {
      setLoading(false);
    }
  };

  // Check if there are any actual pending check-ins or check-outs
  const hasPendingItems =
    (data.pending_checkins && data.pending_checkins.length > 0) ||
    (data.pending_checkouts && data.pending_checkouts.length > 0);

  const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const currentHour = nowIST.getHours();
  const isAfter3PM = currentHour >= 15; // 3:00 PM IST is 15:00

  // Admin is NEVER locked. A regular user cannot close at or after 3:00 PM if there are pending check-ins or check-outs
  const isLockedForUser = !isAdmin && isAfter3PM && hasPendingItems;
  const canClose = !isLockedForUser;

  const handleClose = () => {
    if (canClose) onClose();
  };

  const renderCheckinsTable = () => (
    <Box sx={{ mb: { xs: 2.5, sm: 4 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <NotificationsActiveIcon sx={{ color: "#4B90FC", fontSize: { xs: 16, sm: 20 } }} />
        <Typography variant="h6" sx={{ color: "#4B90FC", fontWeight: "bold", fontSize: { xs: "0.85rem", sm: "1rem" } }}>
          Pending Check-ins
        </Typography>
      </Box>
      <TableContainer component={Paper} sx={{ bgcolor: "#0E1729", border: "1px solid #3a4a6b", borderRadius: 1, overflowX: "auto", maxWidth: "100%" }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "#1A2A4A" }}>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Company Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Booking ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Guest Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Check-in</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Total Rooms</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Pending Rooms</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Gross Amt</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Advance</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Balance</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.pending_checkins.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} sx={{ color: "#8faac8", textAlign: 'center', py: 2, fontSize: '11px' }}>No pending check-ins for today</TableCell>
              </TableRow>
            ) : (
              data.pending_checkins.map((item, idx) => (
                <TableRow key={item.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(75, 144, 252, 0.05)' } }}>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.company_name}</TableCell>
                  <TableCell sx={{ color: "#4B90FC", borderBottom: "1px solid #1A2A4A", fontWeight: '500', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.booking_id}</TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.check_in_guest_name || item.guest_name}</TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    {item.check_in_date && dayjs(item.check_in_date).format("DD-MM-YYYY")}
                  </TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1 }}>
                    {item.no_of_rooms || 1}
                  </TableCell>
                  <TableCell sx={{ color: "#fed33d", borderBottom: "1px solid #1A2A4A", textAlign: 'center', fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1 }}>
                    {Math.max(0, (item.no_of_rooms || 1) - (item.checked_in_rooms_count || 0))}
                  </TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.total_gross_amt || item.total_gross || item.gross_amount || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.advance_amt || item.advance || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ color: "#fed33d", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.balance_amt || item.balance || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ borderBottom: "1px solid #1A2A4A", textAlign: 'center', py: 0.8, px: 1 }}>
                    <Button 
                      size="small" 
                      variant="contained" 
                      onClick={() => {
                        handleClose();
                        navigate('/reservation-form', { state: { initialData: item } });
                      }}
                      sx={{ bgcolor: "#4B90FC", minWidth: "45px", fontSize: "10px", py: 0.2, px: 1 }}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const renderCheckoutsTable = () => (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <NotificationsActiveIcon sx={{ color: "#F44336", fontSize: { xs: 16, sm: 20 } }} />
        <Typography variant="h6" sx={{ color: "#F44336", fontWeight: "bold", fontSize: { xs: "0.85rem", sm: "1rem" } }}>
          Pending Check-outs
        </Typography>
      </Box>
      <TableContainer component={Paper} sx={{ bgcolor: "#0E1729", border: "1px solid #3a4a6b", borderRadius: 1, overflowX: "auto", maxWidth: "100%" }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "#1A2A4A" }}>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Room</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Company Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Booking ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Guest Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Check-out</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Gross Amt</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Advance</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Balance</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.pending_checkouts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} sx={{ color: "#8faac8", textAlign: 'center', py: 2, fontSize: '11px' }}>No pending check-outs for today</TableCell>
              </TableRow>
            ) : (
              data.pending_checkouts.map((item, idx) => (
                <TableRow key={item.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.05)' } }}>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.room_number}</TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.company_name}</TableCell>
                  <TableCell sx={{ color: "#F44336", borderBottom: "1px solid #1A2A4A", fontWeight: '500', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.booking_id || item.reservation_id}</TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.check_in_guest_name || item.guest_name}</TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    {item.check_out_date && dayjs(item.check_out_date).format("DD-MM-YYYY")}
                  </TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.total_gross_amt || item.total_gross || item.gross_amount || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.advance_amt || item.advance || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ color: "#fed33d", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                    ₹{Number(item.balance_amt || item.balance || 0).toFixed(0)}
                  </TableCell>
                  <TableCell sx={{ borderBottom: "1px solid #1A2A4A", textAlign: 'center', py: 0.8, px: 1 }}>
                    <Button 
                      size="small" 
                      variant="contained" 
                      onClick={() => {
                        handleClose();
                        navigate(`/checkout-form/${item.id}`, { state: { initialData: item } });
                      }}
                      sx={{ bgcolor: "#F44336", '&:hover': {bgcolor: "#d32f2f"}, minWidth: "45px", fontSize: "10px", py: 0.2, px: 1 }}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const renderBalancesTable = () => {
    const balances = data.pending_balances || [];
    return (
      <Box sx={{ mt: { xs: 2.5, sm: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <AccountBalanceWalletIcon sx={{ color: "#FF9800", fontSize: { xs: 16, sm: 20 } }} />
          <Typography variant="h6" sx={{ color: "#FF9800", fontWeight: "bold", fontSize: { xs: "0.85rem", sm: "1rem" } }}>
            Pending Balances
          </Typography>
          {balances.length > 0 && (
            <Box sx={{ bgcolor: '#FF9800', color: '#000', fontSize: '10px', fontWeight: 'bold', px: 1, py: 0.2, borderRadius: '4px' }}>
              {balances.length}
            </Box>
          )}
        </Box>
        <TableContainer component={Paper} sx={{ bgcolor: "#0E1729", border: "1px solid #3a4a6b", borderRadius: 1, overflowX: "auto", maxWidth: "100%" }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#1A2A4A" }}>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Room</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Company</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Booking ID</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Guest Name</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Status</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Bill Amt</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Paid</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Balance</TableCell>
                {isAdmin && <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Action</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {balances.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} sx={{ color: "#8faac8", textAlign: 'center', py: 2, fontSize: '11px' }}>No pending balances</TableCell>
                </TableRow>
              ) : (
                balances.map((item, idx) => {
                  const totalBal = parseFloat(item.total_balance || item.balance || 0);
                  const isSmallBal = totalBal > 0 && totalBal < 1;
                  return (
                    <TableRow key={item.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(255, 152, 0, 0.05)' } }}>
                      <TableCell sx={{ color: "#FF9800", borderBottom: "1px solid #1A2A4A", fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.room_number}</TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.company_name}</TableCell>
                      <TableCell sx={{ color: "#FF9800", borderBottom: "1px solid #1A2A4A", fontWeight: '500', fontSize: { xs: '10px', sm: '11px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.booking_id}</TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.guest_name}</TableCell>
                      <TableCell sx={{ borderBottom: "1px solid #1A2A4A", py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        <Box sx={{
                          display: 'inline-block',
                          px: 0.8, py: 0.2,
                          borderRadius: '3px',
                          fontSize: '9px',
                          fontWeight: 'bold',
                          bgcolor: (item.status || '').toUpperCase().includes('CHECKED-OUT') || (item.status || '').toUpperCase().includes('CHECKED-OUT') ? 'rgba(244,67,54,0.15)' : 'rgba(76,175,80,0.15)',
                          color: item.is_beverage ? '#ffd700' : (item.status || '').toUpperCase().includes('OUT') ? '#F44336' : '#4CAF50',
                          border: `1px solid ${(item.status || '').toUpperCase().includes('OUT') ? 'rgba(244,67,54,0.3)' : 'rgba(76,175,80,0.3)'}`,
                        }}>
                          {item.is_beverage ? `BEVERAGES (${item.item})` : (item.status || '').toUpperCase().includes('OUT') ? 'CHECKED-OUT' : 'CHECKED-IN'}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{Number(item.bill_amt || item.total || 0).toFixed(0)}
                      </TableCell>
                      <TableCell sx={{ color: "#4CAF50", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{Number(item.pay || 0).toFixed(0)}
                      </TableCell>
                      <TableCell sx={{ color: isSmallBal ? '#8faac8' : '#fed33d', borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{totalBal.toFixed(2)}
                      </TableCell>
                      {isAdmin && (
                        <TableCell sx={{ borderBottom: "1px solid #1A2A4A", textAlign: 'center', py: 0.8, px: 1 }}>
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                            {/* a pending beverage is paid from the room's Beverages, not moved to credit */}
                            {!item.is_beverage && (
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => handleCreditNavigate(item)}
                              sx={{ bgcolor: "#FF9800", '&:hover': { bgcolor: "#F57C00" }, minWidth: "45px", fontSize: "10px", py: 0.2, px: 0.8, color: '#000', fontWeight: 'bold' }}
                            >
                              Credit
                            </Button>
                            )}
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                handleMarkPending(item);
                              }}
                              sx={{ color: "#FF9800", borderColor: "#FF9800", '&:hover': { borderColor: "#F57C00", bgcolor: 'rgba(255, 152, 0, 0.1)' }, minWidth: "45px", fontSize: "10px", py: 0.2, px: 0.8, fontWeight: 'bold' }}
                            >
                              Pending
                            </Button>
                          </Box>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderAmountsTable = () => {
    const amounts = data.pending_amounts || [];
    return (
      <Box sx={{ mt: { xs: 2.5, sm: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <AccountBalanceWalletIcon sx={{ color: "#9c27b0", fontSize: { xs: 16, sm: 20 } }} />
          <Typography variant="h6" sx={{ color: "#9c27b0", fontWeight: "bold", fontSize: { xs: "0.85rem", sm: "1rem" } }}>
            Pending Amounts
          </Typography>
          {amounts.length > 0 && (
            <Box sx={{ bgcolor: '#9c27b0', color: '#fff', fontSize: '10px', fontWeight: 'bold', px: 1, py: 0.2, borderRadius: '4px' }}>
              {amounts.length}
            </Box>
          )}
        </Box>
        <TableContainer component={Paper} sx={{ bgcolor: "#0E1729", border: "1px solid #3a4a6b", borderRadius: 1, overflowX: "auto", maxWidth: "100%" }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#1A2A4A" }}>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Room</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Company</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Booking ID</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Guest Name</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Status</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Bill Amt</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Paid</TableCell>
                <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Total Balance</TableCell>
                {isAdmin && <TableCell sx={{ color: "#8faac8", fontWeight: "bold", borderBottom: "1px solid #3a4a6b", textAlign: 'center', fontSize: { xs: '11px', sm: '12px' }, py: 1, px: 1, whiteSpace: 'nowrap' }}>Action</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {amounts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} sx={{ color: "#8faac8", textAlign: 'center', py: 2, fontSize: '11px' }}>No pending amounts</TableCell>
                </TableRow>
              ) : (
                amounts.map((item, idx) => {
                  const totalBal = parseFloat(item.total_balance || item.balance || 0);
                  const isSmallBal = totalBal > 0 && totalBal < 1;
                  return (
                    <TableRow key={item.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(156, 39, 176, 0.05)' } }}>
                      <TableCell sx={{ color: "#9c27b0", borderBottom: "1px solid #1A2A4A", fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.room_number}</TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.company_name}</TableCell>
                      <TableCell sx={{ color: "#9c27b0", borderBottom: "1px solid #1A2A4A", fontWeight: '500', fontSize: { xs: '10px', sm: '11px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.booking_id}</TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>{item.guest_name}</TableCell>
                      <TableCell sx={{ borderBottom: "1px solid #1A2A4A", py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        <Box sx={{
                          display: 'inline-block',
                          px: 0.8, py: 0.2,
                          borderRadius: '3px',
                          fontSize: '9px',
                          fontWeight: 'bold',
                          bgcolor: (item.status || '').toUpperCase().includes('CHECKED-OUT') || (item.status || '').toUpperCase().includes('CHECKED-OUT') ? 'rgba(244,67,54,0.15)' : 'rgba(76,175,80,0.15)',
                          color: item.is_beverage ? '#ffd700' : (item.status || '').toUpperCase().includes('OUT') ? '#F44336' : '#4CAF50',
                          border: `1px solid ${(item.status || '').toUpperCase().includes('OUT') ? 'rgba(244,67,54,0.3)' : 'rgba(76,175,80,0.3)'}`,
                        }}>
                          {item.is_beverage ? `PENDING BEVERAGES (${item.item})` : (item.status || '').toUpperCase().includes('OUT') ? 'CHECKED-OUT' : 'CHECKED-IN'}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ color: "#fff", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{Number(item.bill_amt || item.total || 0).toFixed(0)}
                      </TableCell>
                      <TableCell sx={{ color: "#4CAF50", borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{Number(item.pay || 0).toFixed(0)}
                      </TableCell>
                      <TableCell sx={{ color: isSmallBal ? '#8faac8' : '#fed33d', borderBottom: "1px solid #1A2A4A", textAlign: 'right', fontWeight: 'bold', fontSize: { xs: '11px', sm: '12px' }, py: 0.8, px: 1, whiteSpace: 'nowrap' }}>
                        ₹{totalBal.toFixed(2)}
                      </TableCell>
                      {isAdmin && (
                        <TableCell sx={{ borderBottom: "1px solid #1A2A4A", textAlign: 'center', py: 0.8, px: 1 }}>
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={async () => {
                                if (await appConfirm("Are you sure you want to delete this pending amount?")) {
                                  handleDeletePendingAmount(item.id);
                                }
                              }}
                              sx={{ color: "#F44336", borderColor: "#F44336", '&:hover': { bgcolor: "rgba(244, 67, 54, 0.1)", borderColor: "#D32F2F" }, minWidth: "45px", fontSize: "10px", py: 0.2, px: 0.8, fontWeight: 'bold', letterSpacing: 0.5 }}
                            >
                              Delete
                            </Button>
                          </Box>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={canClose ? handleClose : undefined}
        maxWidth="lg"
        fullWidth
        disableEscapeKeyDown={!canClose}
        PaperProps={{
          sx: {
            bgcolor: "#111C31",
            backgroundImage: 'none',
            border: !canClose ? '2px solid #F44336' : '1px solid #3a4a6b',
            borderRadius: { xs: 1, sm: 2 },
            position: 'relative',
            overflow: 'hidden',
            m: { xs: 1, sm: 3 },
            maxHeight: { xs: '94vh', sm: '90vh' },
            width: { xs: 'calc(100% - 16px)', sm: '100%' }
          }
        }}
      >
        <DialogTitle sx={{
          bgcolor: "#0E1729",
          color: "#fff",
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #3a4a6b',
          py: { xs: 1, sm: 1.5 },
          px: { xs: 1.5, sm: 2 }
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {!canClose && <LockIcon sx={{ color: '#F44336', fontSize: { xs: 16, sm: 20 } }} />}
            <Typography variant="h6" sx={{ fontWeight: 'bold', fontSize: { xs: '14px', sm: '18px' } }}>Todays Pending Actions</Typography>
            {!canClose && (
              <Box sx={{
                bgcolor: '#F44336',
                color: '#fff',
                fontSize: { xs: '8px', sm: '10px' },
                fontWeight: 'bold',
                px: { xs: 0.6, sm: 1 },
                py: 0.3,
                borderRadius: '4px',
                letterSpacing: '0.5px'
              }}>
                ACTION REQUIRED
              </Box>
            )}
          </Box>

          {/* Only show close button if user can close */}
          {canClose ? (
            <IconButton onClick={handleClose} size="small" sx={{ color: "#8faac8", '&:hover': { color: '#fff' } }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <AdminPanelSettingsIcon sx={{ color: '#F44336', fontSize: 16 }} />
              <Typography sx={{ color: '#F44336', fontSize: { xs: '10px', sm: '12px' }, fontWeight: 'bold' }}>
                ADMIN ONLY
              </Typography>
            </Box>
          )}
        </DialogTitle>

        <DialogContent sx={{ p: { xs: 1.5, sm: 3 } }}>
          {loading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', py: 6, gap: 2 }}>
              <CircularProgress size={36} thickness={4} sx={{ color: '#4B90FC' }} />
              <Typography sx={{ color: '#8faac8', fontSize: '12px' }}>Fetching pending information...</Typography>
            </Box>
          ) : (
            <Box>
              {renderCheckinsTable()}
              {renderCheckoutsTable()}
              {renderBalancesTable()}
              {renderAmountsTable()}
            </Box>
          )}
        </DialogContent>

        <Divider sx={{ bgcolor: '#3a4a6b' }} />

        <Box sx={{ p: { xs: 1, sm: 1.5 }, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#0E1729' }}>
          {/* Warning message for regular users when blocked */}
          {!canClose && !loading && (
            <Box sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.8,
              bgcolor: 'rgba(244, 67, 54, 0.1)',
              border: '1px solid rgba(244, 67, 54, 0.4)',
              borderRadius: 1,
              px: { xs: 1, sm: 2 },
              py: 0.6,
              flex: 1,
              mr: { xs: 1, sm: 2 }
            }}>
              <LockIcon sx={{ color: '#F44336', fontSize: { xs: 14, sm: 16 } }} />
              <Typography sx={{ color: '#F44336', fontSize: { xs: '10.5px', sm: '13px' }, fontWeight: 'bold' }}>
                3:00 PM Lock Active — Clear all pending check-ins & check-outs to unlock screen
              </Typography>
            </Box>
          )}

          {/* Close button — only when canClose is true */}
          {canClose ? (
            <Button
              variant="contained"
              size="small"
              onClick={handleClose}
              sx={{
                bgcolor: '#3a4a6b',
                color: '#fff',
                textTransform: 'none',
                fontSize: { xs: '12px', sm: '14px' },
                px: { xs: 1.5, sm: 2.5 },
                py: 0.4,
                '&:hover': { bgcolor: '#4B90FC' }
              }}
            >
              Close
            </Button>
          ) : (
            <Button
              variant="contained"
              size="small"
              disabled
              startIcon={<LockIcon />}
              sx={{
                bgcolor: 'rgba(244, 67, 54, 0.2) !important',
                color: '#F44336 !important',
                textTransform: 'none',
                borderRadius: 1,
                fontSize: { xs: '11px', sm: '13px' },
                border: '1px solid rgba(244, 67, 54, 0.4)',
                cursor: 'not-allowed',
                minWidth: { xs: 130, sm: 160 }
              }}
            >
              Locked (3:00 PM)
            </Button>
          )}
        </Box>
      </Dialog>

      {/* Full-screen overlay blocker for regular users with pending items */}
      {open && !canClose && !loading && (
        <Box
          sx={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: 1200,
            // Transparent — clicking anywhere outside the dialog will show a toast-style message
            pointerEvents: 'none'
          }}
        />
      )}
    </>
  );
}
