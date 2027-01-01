import React, { useRef, useEffect, useState } from "react";
import dayjs from "dayjs";
import { Box, Drawer, List, ListItem, ListItemButton, ListItemText, Typography, Collapse, Modal, Button, Paper, IconButton, Badge, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress } from "@mui/material";
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MenuIcon from "@mui/icons-material/Menu";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SearchIcon from "@mui/icons-material/Search";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { logoutUser } from "../redux/actions/loginAction";
import API from "../API/API";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import CheckoutRequestsModal from "./CheckoutRequestsModal";
import CustomerVisitsHistory from "./GuestHistorySearch";
import AllOutCollectPopup from "./AllOutCollectPopup";
import AcAlertWatcher from "./AcAlertWatcher";
import RoomItemWatcher from "./RoomItemWatcher";
import { bubblesOnMove, bubblesOnClick } from "./cursorBubbles";
import DaySlotsDialog from "./common/DaySlotsDialog";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { ADMIN_MENU_KEYS } from "../config/adminMenus";
import { toast } from "react-toastify";

const api = new API();
const SIDEBAR_WIDTH = 210;

// Sidebar (owner's order). who: "all" = every role, "admin" = admin + superadmin, "super" = superadmin only.
// ADMIN role also loses any item unticked in Masters > Admin Access (hide(path)).
const SIDEBAR_TOP = [
  { text: "DASHBOARD", path: "/room-master", who: "all" },
  { text: "GUEST SEARCH", action: "guest-search", hideKey: "guest-search", who: "all" },
  { text: "MASTERS PAGE", path: "/masters-page", who: "super" },
  // BEVERAGES: only under the BEVERAGES REPORT group (removed from the top list)
  { text: "DAY AMOUNT TRANSACTIONS", path: "/day-amount-transactions", who: "all" },
  { text: "PRESENT ROOM STATUS", path: "/room-status-report", who: "admin" },
  { text: "PRESENT OCCUPANCY DATA", path: "/present-occupied-data", who: "all" },
  { text: "PRESENT ROOMS AMOUNT PENDING", path: "/present-rooms-pending", who: "admin" },
  { text: "USER SHIFT", path: "/shift-history", who: "all" },
  { text: "USER DATE WISE ENTRY REPORT", path: "/user-date-wise-entry-report", who: "admin" },
];

const SIDEBAR_GROUPS = [
  {
    group: "ATTENDANCE", items: [
      { text: "EMPLOYEE DETAILS", path: "/employees", who: "admin" },
      { text: "STAFF ATTENDANCE", path: "/staff-attendance", who: "all" },
      { text: "ATTENDANCE REPORT", path: "/attendance-report", who: "admin" },
      { text: "IN / OUT TIME REPORT", path: "/in-out-time-report", who: "admin" },
      { text: "MONTHLY ATTENDANCE", path: "/monthly-attendance", who: "admin" },
      { text: "LEAVE REQUESTS", path: "/leave-requests", who: "admin" },
    ]
  },
  {
    group: "EXPENSES", hideKey: "expenses", items: [
      { text: "EXPENSES ENTRY", path: "/expenses-details", who: "all" },
      { text: "EXPENSES REPORT", path: "/expenses-report", who: "super" },
    ]
  },
  {
    group: "RESERVATIONS", items: [
      { text: "RESERVATIONS", path: "/reservation-form", who: "all" },
      { text: "RESERVATION DATA", path: "/reservation-data-report", who: "admin" },
      { text: "RESERVATION ADVANCE DATA REPORT", path: "/reservation-advance-date-report", who: "admin" },
      { text: "RESERVATIONS HISTORY", path: "/reservation-history", who: "all" },
      { text: "OCCUPANCY REPORT", path: "/occupancy-report", who: "admin" },
      { text: "CALENDAR", path: "/occupancy-calendar", who: "admin" },
    ]
  },
  {
    group: "TRANSACTIONS REPORT", items: [
      { text: "ADVANCE DATA", path: "/advance-data-report", who: "admin" },
      { text: "AMOUNT MONTH WISE", path: "/amount-month-wise-report", who: "admin" },
      { text: "AMOUNT DATE WISE", path: "/amount-date-wise-upi-report", who: "admin" },
    ]
  },
  {
    group: "CREDIT REPORT", items: [
      { text: "CREDIT REPORT", path: "/credit-report", who: "admin" },
      { text: "CREDIT CLEARANCE", path: "/credit-clearance", who: "super" },
      { text: "CREDIT & PAYMENTS CLEAR", path: "/credit-payments-report", who: "admin" },
    ]
  },
  {
    group: "RECEIPT - VOUCHER REPORT", items: [
      { text: "RECEIPT PAY AND REPORTS", path: "/payment-receipts-report", who: "super" },
      { text: "AMOUNT REFUND REPORT", path: "/refund-report", who: "admin" },
    ]
  },
  {
    group: "BOOKINGS REPORT", items: [
      { text: "BULK ROOMS", path: "/bulk-rooms", who: "admin" },
      { text: "CHECK-IN / CHECK-OUT REPORT", path: "/guest-movement-report", who: "admin" },
    ]
  },
  {
    group: "INVOICE & AUDIT REPORT", items: [
      { text: "INVOICE DATA REPORT", path: "/invoice-data-report", who: "admin" },
      { text: "AUDIT SUMMARY", path: "/audit-report", who: "all" },
      { text: "TOTAL SUMMARY", path: "/guest-summary-report", who: "admin" },
    ]
  },
  {
    group: "BREAKFAST REPORT", items: [
      { text: "BREAKFAST & FOOD REPORT", path: "/breakfast-plan-report", who: "all" },
      { text: "COMPLIMENTARY BREAKFAST", path: "/complimentary-breakfast", who: "all" },
    ]
  },
  {
    group: "BUSINESS REPORT", items: [
      { text: "OLD SUMMARY REPORT", path: "/old-summary-report", who: "admin" },
      { text: "BUSINESS REPORT", path: "/business-report", who: "admin" },
      { text: "ARR REPORT", path: "/arr-report", who: "admin" },
    ]
  },
  {
    group: "LOW PRICE BOOKING", items: [
      { text: "LOW RATE BOOKING APPROVAL", path: "/low-rate-approval-report", who: "super" },
      { text: "LOW PRICE DATA REPORT", path: "/low-price-data-report", who: "admin" },
    ]
  },
  {
    group: "BEVERAGES REPORT", items: [
      { text: "BEVERAGES", path: "/stock", who: "all" },
      { text: "BEVERAGES REPORT", path: "/beverages-report", who: "admin" },
      { text: "ROOM ITEMS (PENDING)", path: "/room-items-report", who: "all" },
    ]
  },
  // everything not in the owner's list
  {
    group: "OTHERS", items: [
      { text: "USER MANAGEMENT", path: "/user-management", who: "admin" },
      { text: "ID PROOFS UPLOAD", path: "/id-proofs", who: "admin", alsoActive: "/guest-images" },
      { text: "MAINTENANCE REPORT", path: "/maintenance-report", who: "admin" },
      { text: "ADDITIONAL SERVICES", path: "/additional-service-report", who: "admin" },
    ]
  },
];

const navButtonStyle = {
  bgcolor: "#1a2236",
  color: "white",
  px: 1.5,
  height: '30px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 12,
  borderRadius: 0,
  cursor: "pointer",
  borderRight: '1px solid #576478',
  "&:hover": { bgcolor: "rgba(255,255,255,0.1)" },
  fontWeight: "400"
};

const CustomDateInput = React.forwardRef(({ value, onClick }, ref) => (
  <Box
    onClick={onClick}
    ref={ref}
    sx={{
      bgcolor: '#1a2236',
      color: 'white',
      px: { xs: 1, sm: 1.5 },
      height: { xs: '26px', sm: '30px' },
      display: 'flex',
      alignItems: 'center',
      fontSize: { xs: '11px', sm: '13px' },
      fontWeight: '400',
      cursor: 'pointer',
      minWidth: { xs: '90px', sm: '120px' },
      ml: { xs: 0.5, sm: 1 },
      border: '1px solid #576478',
      borderRadius: '4px',
      position: 'relative',
      "&:hover": { bgcolor: "rgba(255,255,255,0.1)" }
    }}
  >
    {value}
    <Box sx={{ ml: 'auto', opacity: 0.6, fontSize: { xs: '12px', sm: '14px' } }}>📅</Box>
  </Box>
));

export default function MasterLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  // sidebar group opened by the user (null = the group of the page on screen; "" = all closed)
  const [openGroup, setOpenGroup] = useState(null);
  const [currentDate, setCurrentDate] = useState(dayjs().format("YYYY-MM-DD"));
  // phones: clock button (top bar, next to DASH) -> free rooms of the dashboard date by 3 / 6 HOURS start time
  const [slotsDate, setSlotsDate] = useState(null);
  const [summary, setSummary] = useState({
    Occupied: 0,
    Available: 0,
    Reserved: 0,
    NotReady: 0,
    Maintenance: 0,
    Block: 0
  });
  // Continue / Check In / Reserved of the header date: same source as the Occupancy Calendar page (null = not loaded)
  const [dayCounts, setDayCounts] = useState(null);
  const lastSummaryRequest = useRef(0);
  const [user, setUser] = useState(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hotelName, setHotelName] = useState("");
  const [checkoutRequestsOpen, setCheckoutRequestsOpen] = useState(false);
  const [guestHistoryOpen, setGuestHistoryOpen] = useState(false);
  const [clock, setClock] = useState(dayjs());
  useEffect(() => {
    const timer = setInterval(() => setClock(dayjs()), 1000);
    return () => clearInterval(timer);
  }, []);
  // sidebar menus hidden for the ADMIN role (Masters > Admin Access)
  const [adminHidden, setAdminHidden] = useState([]);
  useEffect(() => {
    const load = () => api.get("api/admin-access", null, true).then((res) => setAdminHidden((res?.data?.hidden || []).filter((k) => ADMIN_MENU_KEYS.includes(k)))).catch(() => { });
    load();
    window.addEventListener("admin-access-changed", load);
    return () => window.removeEventListener("admin-access-changed", load);
  }, []);
  const [balanceBlockOpen, setBalanceBlockOpen] = useState(false);
  const [pendingBalances, setPendingBalances] = useState([]);
  const [balanceLoading, setBalanceLoading] = useState(false);

  const checkIsMobile = () => {
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobileWidth = window.innerWidth <= 900;
    return isMobileUA || isMobileWidth;
  };

  const [isMobileNav, setIsMobileNav] = useState(checkIsMobile());
  useEffect(() => {
    const handleResize = () => setIsMobileNav(checkIsMobile());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isCheckoutMobilePage = location.pathname.startsWith("/checkout-form") && isMobileNav;

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };
  const fetchUser = async () => {
    try {
      const res = await api.get("api/current-user");
      const userData = res?.data?.user || res?.data;
      if (userData) {
        setUser(userData);
        if (userData.role || userData.user_type) {
          localStorage.setItem("role", (userData.role || userData.user_type).toLowerCase());
        }
        localStorage.setItem("user", JSON.stringify(userData));
      }
    } catch (e) {
      console.error("User fetch failed", e);
    }
  };

  const fetchHotelName = async () => {
    try {
      const res = await api.get("api/hotels");
      const list = res?.data?.data || res?.data || [];
      const first = Array.isArray(list) ? list[0] : list;
      if (first?.name) setHotelName(first.name.toUpperCase());
    } catch (e) {
      console.error("Hotel fetch failed", e);
    }
  };

  const fetchSummary = async (date) => {
    const activeDate = date || currentDate;
    const requestNo = ++lastSummaryRequest.current; // a slow reply of an older date must not replace the newer one
    setDayCounts(null);
    await Promise.all([
      api.get(`api/room-master/summary?date=${activeDate}`)
        .then((res) => {
          if (requestNo === lastSummaryRequest.current && res?.data?.report) setSummary(res.data.report);
        })
        .catch((e) => console.error("Summary fetch failed", e)),
      api.get(`api/reports/occupancy-calendar?date=${activeDate}`, null, true)
        .then((res) => {
          if (requestNo !== lastSummaryRequest.current) return;
          setDayCounts((res?.data?.days || []).find((d) => d.date === activeDate) || null);
        })
        .catch((e) => console.error("Occupancy calendar counts fetch failed", e)),
    ]);
  };

  const handleDateChange = (newDateStr) => {
    setCurrentDate(newDateStr);
    // Notify room-master or other components of the change
    // Using a delay to ensure state is set or passing raw date
    window.dispatchEvent(new CustomEvent('dashboard-date-change', { detail: newDateStr }));
  };

  useEffect(() => {
    fetchSummary(currentDate);
    fetchUser();
    fetchHotelName();

    const handleDateEvent = (e) => {
      let newDate = currentDate;
      if (e.detail === 'prev') newDate = dayjs(currentDate).subtract(7, 'day').format("YYYY-MM-DD");
      else if (e.detail === 'next') newDate = dayjs(currentDate).add(7, 'day').format("YYYY-MM-DD");
      else if (e.detail === 'today') newDate = dayjs().format("YYYY-MM-DD");
      else if (e.detail && dayjs(e.detail).isValid()) newDate = e.detail; // Handle direct date from picker

      setCurrentDate(newDate);
    };

    const handleNotificationEvent = () => {
      setCheckoutRequestsOpen(true);
    };

    window.addEventListener('dashboard-date-change', handleDateEvent);
    window.addEventListener('open-notifications', handleNotificationEvent);
    return () => {
      window.removeEventListener('dashboard-date-change', handleDateEvent);
      window.removeEventListener('open-notifications', handleNotificationEvent);
    };
  }, [currentDate]);

  const TARGET_BACKUP_EMAIL = "prabhuprabhu03052000@gmail.com";

  // Database backup email: ONLY when a daily user (role "user") clicks LOGOUT, every time, one email.
  // No backup mail at any other time (no daily auto backup on page load, none from EXPORT, none for admins).
  // Fire-and-forget: building the dump can take long, so logout must never wait for it.
  // api.post builds its headers synchronously, so the request keeps the token even after logout clears it.
  const triggerLogoutBackup = () => {
    const role = (localStorage.getItem("role") || "").toLowerCase();
    if (role !== "user") return;
    toast.info(`Sending database backup to ${TARGET_BACKUP_EMAIL}...`);
    api.post("api/database/email-backup", { email: TARGET_BACKUP_EMAIL }, true)
      .then(() => toast.success(`Database backup email sent to ${TARGET_BACKUP_EMAIL}`))
      .catch((err) => {
        console.warn("Backup email failed during logout", err);
        toast.error("Database backup email could not be sent");
      });
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    try {
      triggerLogoutBackup();
    } catch (e) { }
    dispatch(logoutUser(navigate));
  };

  const handleLogoutClick = async () => {
    const userRole = (localStorage.getItem("role") || "").toLowerCase();
    const isUserAdmin = userRole === "admin" || userRole === "superadmin";

    if (isUserAdmin) {
      setIsLogoutModalOpen(true);
      setMobileOpen(false);
      return;
    }

    setBalanceLoading(true);
    setMobileOpen(false);
    try {
      const res = await api.get('api/reports/pending-actions');
      const data = res.data || res || {};
      const balances = data.pending_balances || [];
      if (balances.length > 0) {
        setPendingBalances(balances);
        setBalanceBlockOpen(true);
      } else {
        setIsLogoutModalOpen(true);
      }
    } catch (e) {
      setIsLogoutModalOpen(true);
    } finally {
      setBalanceLoading(false);
    }
  };

  const handleExportDatabase = async () => {
    try {
      const token = localStorage.getItem("token");
      const url = `${api.baseURL}api/database/export`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          Accept: "application/octet-stream, application/json, */*"
        }
      });

      let resToUse = response;
      if (!resToUse.ok) {
        const fallbackUrl = `${api.baseURL}api/database/download`;
        resToUse = await fetch(fallbackUrl, {
          method: "GET",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            Accept: "application/octet-stream, application/json, */*"
          }
        });
      }

      if (!resToUse.ok) {
        throw new Error(`Export failed with status ${resToUse.status}`);
      }

      const blob = await resToUse.blob();
      const contentDisposition = resToUse.headers.get("content-disposition");
      let fileName = `database_export_${dayjs().format("YYYY-MM-DD")}.sql`;

      if (contentDisposition && contentDisposition.includes("filename=")) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(contentDisposition);
        if (matches != null && matches[1]) {
          fileName = matches[1].replace(/['"]/g, '');
        }
      }

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Database export error:", error);
      try {
        const token = localStorage.getItem("token");
        const fallbackUrl = `${api.baseURL}api/database/export${token ? `?token=${token}` : ""}`;
        window.open(fallbackUrl, "_blank");
      } catch (e) {
        console.error("Fallback export error", e);
      }
    }
  };

  const contentRef = useRef(null);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  const userRole = (user?.role || localStorage.getItem("role") || "").toLowerCase();
  const isAdminOrSuperAdmin = userRole === "admin" || userRole === "superadmin";
  const isSuperAdmin = userRole === "superadmin";
  // ADMIN role: menus unticked by superadmin in Masters > Admin Access are hidden
  const hide = (key) => userRole === "admin" && adminHidden.includes(key);
  const canSee = (key) => isAdminOrSuperAdmin && !hide(key);
  // ADMIN typed the address of a hidden page: back to the dashboard
  const blockedPath = userRole === "admin" && adminHidden.some((k) => k.startsWith("/") && location.pathname.startsWith(k))
    || (userRole === "admin" && adminHidden.includes("expenses") && location.pathname.startsWith("/expenses-"))
    // EXPENSES REPORT: superadmin only (web + mobile)
    || (!!userRole && !isSuperAdmin && (location.pathname.startsWith("/expenses-report") || location.pathname.startsWith("/mobile-app/expenses-report") || location.pathname.startsWith("/masters-page") || location.pathname.startsWith("/credit-clearance") || location.pathname.startsWith("/payment-receipts-report")))
    // OCCUPANCY REPORT / BEVERAGES REPORT: never for USER role
    || (!!userRole && !isAdminOrSuperAdmin && (location.pathname.startsWith("/occupancy-report") || location.pathname.startsWith("/beverages-report") || location.pathname.startsWith("/low-price-data-report") || location.pathname.startsWith("/user-date-wise-entry-report")))
    // ID PROOFS unticked for ADMIN: its guest-images page too
    || (userRole === "admin" && adminHidden.includes("/id-proofs") && location.pathname.startsWith("/guest-images"));
  useEffect(() => {
    if (blockedPath) { toast.error("No access to this page"); navigate("/room-master", { replace: true }); }
  }, [blockedPath, navigate]);

  // sidebar rules: role ("who") + Admin Access (hide) for the ADMIN role
  const allowed = (it) => {
    if (it.who === "super" && !isSuperAdmin) return false;
    if (it.who === "admin" && !isAdminOrSuperAdmin) return false;
    if (hide(it.hideKey || it.path)) return false;
    return true;
  };
  const isOn = (it) => !!it.path && (location.pathname.startsWith(it.path) || (!!it.alsoActive && location.pathname.startsWith(it.alsoActive)));
  const openItem = (it) => {
    setMobileOpen(false);
    if (it.action === "guest-search") { setGuestHistoryOpen(true); return; }
    navigate(it.path);
  };
  // sidebar buttons: same frosted grey glass as the "More" button (no animation)
  const sbBtn = (on, sub = false) => ({
    mx: 1, my: "2px", py: sub ? 0.3 : 0.5, pl: sub ? 2.5 : 1.5, pr: 1, minHeight: sub ? 26 : 30, borderRadius: 0, position: "relative",
    border: "1px solid transparent",
    // menu names in one line; a longer name ends with "..." (full name on mouse over)
    "& .MuiListItemText-root": { minWidth: 0, my: 0 },
    "& .MuiListItemText-primary": { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
    "&:hover": { bgcolor: "rgba(255,255,255,0.06)" },
    // the arrow bubble: a ring around the arrow on mouse over / while the group is open
    "&:hover .sb-arrow": { opacity: "1 !important", bgcolor: "rgba(0,215,215,0.22) !important", borderColor: "#00d7d7 !important", color: "#ffffff !important", boxShadow: "0 0 6px rgba(0,215,215,0.6) !important" },
    // only the chosen menu (page on screen / open group) gets the bright glass box
    ...(on && {
      // top: header colour (#111C31), no grey shine; bottom: the cyan light as before
      bgcolor: "#111C31",
      backgroundImage: "linear-gradient(0deg, rgba(0,215,215,0.40) 0%, rgba(0,215,215,0) 75%)",
      border: "1px solid #576478", borderBottomColor: "#00d7d7",
      boxShadow: "0 0 10px rgba(0,215,215,0.35), 0 2px 6px rgba(0,0,0,0.5)",
      "&:hover": { bgcolor: "#111C31", filter: "brightness(1.1)" },
    }),
  });
  const arrowBubble = (open, sign) => (
    <Box className="sb-arrow" component="span" sx={{
      opacity: sign && !open ? 0 : 1, transition: "opacity 0.15s ease",
      width: 20, height: 20, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
      fontSize: "9px", border: "1px solid", borderColor: open ? "#00d7d7" : "transparent",
      bgcolor: open ? "rgba(0,215,215,0.22)" : "transparent", color: open ? "#ffffff" : "#8899bb",
      boxShadow: open ? "0 0 6px rgba(0,215,215,0.6)" : "none",
    }}>{sign || (open ? "▲" : "▼")}</Box>
  );
  const topItem = (it, key) => {
    // DASHBOARD never gets the box: it looks like every other menu
    const on = it.path === "/room-master" ? false : it.action === "guest-search" ? guestHistoryOpen : isOn(it);
    return (
      <ListItem key={key} disablePadding>
        <ListItemButton onClick={() => openItem(it)} sx={sbBtn(on)} title={it.text}>
          {it.action === "guest-search" && <SearchIcon sx={{ fontSize: 15, color: "#00d7d7", mr: 0.8 }} />}
          <ListItemText primary={it.text} primaryTypographyProps={{ fontSize: 11, fontWeight: on ? "bold" : "normal", color: on ? "#ffffff" : "#b0b8c4" }} />
        </ListItemButton>
      </ListItem>
    );
  };
  const visibleGroups = SIDEBAR_GROUPS
    .filter((g) => !hide(g.hideKey))
    .map((g) => ({ ...g, items: g.items.filter(allowed) }))
    .filter((g) => g.items.length > 0);

  const drawerContent = (
    <Box sx={{ minHeight: "100%" }}>
      <Box sx={{ pt: 1 }} />
      <List sx={{ py: 0 }}>
        {/* DIRECT MENUS (owner's order) */}
        {SIDEBAR_TOP.map((it, i) => (it.gap
          ? <Box key={`gap${i}`} sx={{ borderTop: "1px solid #2a3a55", my: 0.5, mx: 2 }} />
          : (allowed(it) ? topItem(it, it.text) : null)))}

        {/* GROUPS: click the name to open its menus */}
        <Box sx={{ borderTop: "1px solid #2a3a55", my: 0.5, mx: 2 }} />
        {visibleGroups.map((g) => {
          const hasActive = g.items.some(isOn);
          const open = openGroup === g.group || (openGroup === null && hasActive);
          return (
            <React.Fragment key={g.group}>
              <ListItem disablePadding>
                <ListItemButton onClick={() => setOpenGroup(open ? "" : g.group)} sx={sbBtn(open)} title={g.group}>
                  <ListItemText primary={g.group} primaryTypographyProps={{ fontSize: 11, color: hasActive ? "#ffffff" : "#b0b8c4", fontWeight: open || hasActive ? "bold" : "normal" }} />
                  {arrowBubble(open)}
                </ListItemButton>
              </ListItem>
              <Collapse in={open} timeout="auto" unmountOnExit>
                {g.items.map((it) => {
                  const on = isOn(it);
                  return (
                    <ListItemButton key={it.path} onClick={() => openItem(it)} sx={{ ...sbBtn(on, true), ml: 2.5 }} title={it.text}>
                      <ListItemText primary={it.text} primaryTypographyProps={{ fontSize: 10, fontWeight: on ? "bold" : "normal", color: on ? "#ffffff" : "#b0b8c4" }} />
                    </ListItemButton>
                  );
                })}
              </Collapse>
            </React.Fragment>
          );
        })}
        <Box sx={{ borderTop: "1px solid #2a3a55", my: 0.5, mx: 2 }} />

        {/* PENDING */}
        <ListItem disablePadding sx={{ display: { xs: 'block', sm: 'none' } }}>
          <ListItemButton
            onClick={() => {
              setMobileOpen(false);
              if (location.pathname !== "/room-master") {
                navigate("/room-master");
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent('open-pending-actions'));
                }, 300);
              } else {
                window.dispatchEvent(new CustomEvent('open-pending-actions'));
              }
            }}
            sx={{ py: 0.5, px: 2 }}
          >
            <ListItemText
              primary="PENDING"
              primaryTypographyProps={{
                fontSize: 11,
                fontWeight: "normal",
                color: "#b0b8c4"
              }}
            />
          </ListItemButton>
        </ListItem>

        {/* NOTIFICATION */}
        {isAdminOrSuperAdmin && (
          <ListItem disablePadding sx={{ display: { xs: 'block', sm: 'none' } }}>
            <ListItemButton
              onClick={() => {
                setMobileOpen(false);
                setCheckoutRequestsOpen(true);
              }}
              sx={{ py: 0.5, px: 2 }}
            >
              <ListItemText
                primary="NOTIFICATION"
                primaryTypographyProps={{
                  fontSize: 11,
                  fontWeight: "normal",
                  color: "#b0b8c4"
                }}
              />
            </ListItemButton>
          </ListItem>
        )}

        {/* EXPORT: superadmin only */}
        {isSuperAdmin && <ListItem disablePadding sx={{ display: { xs: 'block', sm: 'none' } }}>
          <ListItemButton
            onClick={() => {
              setMobileOpen(false);
              handleExportDatabase();
            }}
            sx={{ py: 0.5, px: 2 }}
          >
            <ListItemText
              primary="EXPORT"
              primaryTypographyProps={{
                fontSize: 11,
                fontWeight: "normal",
                color: "#b0b8c4"
              }}
            />
          </ListItemButton>
        </ListItem>}

        {/* MOBILE APP: phones only (never shown on the web) */}
        {isMobileNav && (
          <ListItem disablePadding>
            <ListItemButton
              onClick={() => {
                navigate("/mobile-app");
                setMobileOpen(false);
              }}
              sx={{
                py: 0.5,
                px: 2,
                ...(location.pathname.startsWith("/mobile-app") && { bgcolor: "rgba(255,255,255,0.1)" })
              }}
            >
              <ListItemText
                primary="MOBILE APP"
                primaryTypographyProps={{
                  fontSize: 11,
                  fontWeight: location.pathname.startsWith("/mobile-app") ? "bold" : "normal",
                  color: location.pathname.startsWith("/mobile-app") ? "#ffffff" : "#b0b8c4"
                }}
              />
            </ListItemButton>
          </ListItem>
        )}

        <ListItem disablePadding>
          <ListItemButton
            onClick={handleLogoutClick}
            sx={sbBtn(false)}
          >
            <ListItemText
              primary="LOGOUT"
              primaryTypographyProps={{
                fontSize: 11,
                fontWeight: "normal",
                color: "#b0b8c4"
              }}
            />
          </ListItemButton>
        </ListItem>
      </List>
    </Box>
  );

  return (
    // cursor bubbles on every page: around the mouse while it moves, a burst on click
    <Box onMouseMove={bubblesOnMove} onClick={bubblesOnClick} sx={{ display: "flex", height: "100vh", overflow: "hidden", bgcolor: "#111C31" }}>
      {/* HEADER */}
      {!isCheckoutMobilePage && (
        <Box
          sx={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            height: { xs: 60, sm: 70 },
            bgcolor: "#111C31",
            borderBottom: "1px solid #576478",
            color: "white",
            display: "flex",
            alignItems: "center",
            px: { xs: 1, sm: 2 },
            justifyContent: "space-between",
            zIndex: 1300,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center" }}>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 1, display: { sm: 'none' } }}
            >
              <MenuIcon />
            </IconButton>
            <Typography
              variant="h6"
              // phones only: tapping the hotel name opens the Mobile App page
              onClick={isMobileNav ? () => navigate("/mobile-app") : undefined}
              sx={{ fontWeight: "400", m: 0, p: 0, lineHeight: 1, display: { xs: 'block', lg: 'block' }, fontSize: { xs: '14px', sm: '1.25rem' }, cursor: isMobileNav ? 'pointer' : 'default' }}
            >
              {hotelName || "HOTEL"}
            </Typography>
          </Box>

          {/* phones / small screens only: the full button row below is hidden there */}
          <Button
            variant="contained"
            onClick={() => navigate('/room-master')}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              bgcolor: '#1a2236',
              color: '#00d7d7',
              height: '28px',
              mx: 0.5,
              px: 1.5,
              minWidth: 'auto',
              flexShrink: 0,
              fontSize: '11px',
              fontWeight: 'bold',
              border: '1px solid #576478',
              "&:hover": { bgcolor: "rgba(255,255,255,0.1)" }
            }}
          >
            DASH
          </Button>
          <Button
            variant="contained"
            onClick={() => setSlotsDate((dayjs(currentDate).isBefore(dayjs(), "day") ? dayjs() : dayjs(currentDate)).format("YYYY-MM-DD"))}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              bgcolor: '#1a2236', color: '#7fb4ff', height: '28px', width: '30px', mr: 0.5, p: 0, minWidth: 0, flexShrink: 0,
              border: '1px solid #4B90FC',
              "&:hover": { bgcolor: "rgba(75,144,252,0.15)" }
            }}
            aria-label="Free rooms by time"
          >
            <AccessTimeIcon sx={{ fontSize: '18px' }} />
          </Button>
          <DaySlotsDialog date={slotsDate} onClose={() => setSlotsDate(null)}
            onPick={(slot) => { setSlotsDate(null); navigate("/reservation-form", { state: { slotPrefill: slot } }); }} />

          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: "center", flex: { xs: 1, lg: 'none' }, justifyContent: { xs: 'space-between', lg: 'flex-start' } }}>
            <Button
              onClick={() => window.dispatchEvent(new CustomEvent('open-pending-actions'))}
              sx={{
                ...navButtonStyle,
                bgcolor: '#1a2236',
                color: '#ff6b6b',
                mr: { xs: 0.5, sm: 2 },
                border: '1px solid #576478',
                borderRadius: '4px',
                px: { xs: 1, sm: 2 },
                fontWeight: 'bold',
                height: { xs: '26px', sm: '30px' },
                fontSize: { xs: '10px', sm: '12px' },
                minWidth: { xs: 'auto', sm: 'auto' },
                '&:hover': { bgcolor: 'rgba(255,107,107,0.1)' }
              }}
            >
              PENDING
            </Button>

            {(() => {
              const userRole = (localStorage.getItem("role") || "").toLowerCase();
              if (userRole === "admin" || userRole === "superadmin") {
                return (
                  <IconButton
                    onClick={() => setCheckoutRequestsOpen(true)}
                    sx={{ color: '#00d7d7', mr: { xs: 0.5, sm: 2 }, p: 0.5 }}
                  >
                    <NotificationsIcon sx={{ fontSize: { xs: '20px', sm: '24px' } }} />
                  </IconButton>
                );
              }
              return null;
            })()}

            <Box sx={{ display: 'flex', border: '1px solid #576478', borderRadius: '4px', overflow: 'hidden' }}>
              <Box
                onClick={() => window.dispatchEvent(new CustomEvent('dashboard-date-change', { detail: 'prev' }))}
                sx={{ ...navButtonStyle, height: { xs: '26px', sm: '30px' }, px: { xs: 1, sm: 1.5 } }}
              >
                &lt;
              </Box>
              <Box
                onClick={() => window.dispatchEvent(new CustomEvent('dashboard-date-change', { detail: 'today' }))}
                sx={{ ...navButtonStyle, width: { xs: '40px', sm: '60px' }, height: { xs: '26px', sm: '30px' }, fontSize: { xs: '10px', sm: '12px' } }}
              >
                Today
              </Box>
              <Box
                onClick={() => window.dispatchEvent(new CustomEvent('dashboard-date-change', { detail: 'next' }))}
                sx={{ ...navButtonStyle, borderRight: 'none', height: { xs: '26px', sm: '30px' }, px: { xs: 1, sm: 1.5 } }}
              >
                &gt;
              </Box>
            </Box>

            <DatePicker
              selected={new Date(currentDate)}
              onChange={(date) => {
                const formatted = dayjs(date).format("YYYY-MM-DD");
                handleDateChange(formatted);
              }}
              dateFormat="dd-MM-yyyy"
              customInput={<CustomDateInput />}
            />

            <Button
              variant="contained"
              onClick={() => navigate('/room-master')}
              sx={{
                bgcolor: '#1a2236',
                color: '#00d7d7',
                height: { xs: '26px', sm: '30px' },
                ml: { xs: 0.5, sm: 2 },
                fontSize: { xs: '10px', sm: '11px' },
                fontWeight: 'bold',
                border: '1px solid #576478',
                minWidth: { xs: '40px', sm: 'auto' },
                px: { xs: 1, sm: 2 },
                "&:hover": { bgcolor: "rgba(255,255,255,0.1)" }
              }}
            >
              DASH
            </Button>

            {/* superadmin only */}
            {isSuperAdmin && <Button
              variant="contained"
              onClick={handleExportDatabase}
              sx={{
                bgcolor: '#1a2236',
                color: '#8bc34a',
                height: { xs: '26px', sm: '30px' },
                ml: { xs: 0.5, sm: 1 },
                fontSize: { xs: '10px', sm: '11px' },
                fontWeight: 'bold',
                border: '1px solid #576478',
                minWidth: { xs: '40px', sm: 'auto' },
                px: { xs: 1, sm: 2 },
                "&:hover": { bgcolor: "rgba(255,255,255,0.1)" }
              }}
            >
              EXPORT
            </Button>}
          </Box>

          <Box sx={{ display: 'flex', gap: { md: 1, lg: 3 }, alignItems: "center", fontSize: 12, fontWeight: "400" }}>
            <Box sx={{
              // six equal columns (as wide as the longest label), every label and number centred
              display: { xs: 'none', md: 'grid' }, gridTemplateColumns: 'repeat(6, 1fr)', flexShrink: 0, py: '5px',
              border: '1px solid #2f4778', borderRadius: '4px', background: 'linear-gradient(180deg, #14213d 0%, #233f78 100%)',
            }}>
              {[
                { label: "Continue", value: dayCounts?.continue, color: "#ff8a80" },
                { label: "Check In", value: dayCounts?.checkin, color: "#ff8a80" },
                { label: "Reserved", value: dayCounts?.reservation, color: "#8ab4ff" },
                { label: "Maintenance", value: summary.Maintenance, color: "#b0b8c8" },
                { label: "Block", value: summary.Block, color: "#b0b8c8" },
                // available + not ready rooms together
                { label: "Available", value: Number(summary.Available || 0) + Number(summary.NotReady || 0), color: "#2bff5e" },
              ].map((c) => (
                <Box key={c.label} sx={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px',
                  px: { md: '4px', lg: '8px' }, whiteSpace: 'nowrap', borderRight: '1px solid #3b568c', '&:last-child': { borderRight: 0 },
                }}>
                  <Box sx={{ color: '#dbe5f3', fontSize: '11px', lineHeight: '14px' }}>{c.label}</Box>
                  <Box sx={{ color: c.color, fontSize: '14px', fontWeight: 'bold', lineHeight: '16px' }}>{c.value ?? "-"}</Box>
                </Box>
              ))}
            </Box>
            <Box sx={{ color: "#fff", ml: { xs: 0, md: 2 }, opacity: 0.9, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2 }}>
              <Typography sx={{ fontSize: '10px', color: '#fff', fontWeight: 'bold' }}>USER: {(user?.username || "").toUpperCase()}</Typography>
              <Typography sx={{ fontSize: '9px', color: '#fff', opacity: 0.8 }}>{(user?.role || "").toUpperCase()}</Typography>
              {/* system (this computer's) date and time, ticking every second */}
              <Typography sx={{ fontSize: '10px', color: '#ffffff', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                {clock.format("DD-MM-YYYY hh:mm:ss A")}
              </Typography>
            </Box>
          </Box>
        </Box>
      )}

      {/* MOBILE SIDEBAR */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', sm: 'none' },
          "& .MuiDrawer-paper": {
            width: SIDEBAR_WIDTH,
            boxSizing: "border-box",
            bgcolor: "#111C31",
            color: "white",
            borderRight: "none",
            pt: "65px",
          },
        }}
      >
        {drawerContent}
      </Drawer>

      {/* DESKTOP SIDEBAR */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', sm: 'block' },
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: SIDEBAR_WIDTH,
            boxSizing: "border-box",
            bgcolor: "#111C31",
            color: "white",
            borderRight: "none",
            top: 70,
            height: "calc(100vh - 70px)"
          },
        }}
        open
      >
        {drawerContent}
      </Drawer>

      {/* Logout Confirmation Modal */}
      <Modal
        open={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Paper sx={{
          p: 3,
          bgcolor: "#111C31",
          color: "white",
          border: "1px solid #576478",
          width: 350,
          textAlign: "center",
          outline: "none"
        }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: "bold" }}>Confirm Logout</Typography>
          <Typography sx={{ mb: 3, opacity: 0.8 }}>Do you want to logout or not?</Typography>
          <Box sx={{ display: "flex", gap: 2 }}>
            <Button
              fullWidth
              variant="outlined"
              onClick={() => setIsLogoutModalOpen(false)}
              sx={{ color: "white", borderColor: "#576478", textTransform: "none" }}
            >
              Cancel
            </Button>
            <Button
              fullWidth
              variant="contained"
              onClick={handleLogout}
              sx={{ bgcolor: "#ff6b6b", "&:hover": { bgcolor: "#ff4f4f" }, textTransform: "none" }}
            >
              Logout
            </Button>
          </Box>
        </Paper>
      </Modal>

      {/* Balance Block Modal — prevents regular user from logging out with pending balances */}
      <Modal
        open={balanceBlockOpen}
        onClose={() => setBalanceBlockOpen(false)}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Paper sx={{
          p: 0,
          bgcolor: "#111C31",
          color: "white",
          border: "2px solid #FF9800",
          width: 600,
          maxHeight: '80vh',
          overflow: 'hidden',
          outline: "none",
          borderRadius: 2
        }}>
          <Box sx={{ p: 2, bgcolor: '#1A2A4A', display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: '1px solid #3a4a6b' }}>
            <WarningAmberIcon sx={{ color: '#FF9800', fontSize: 28 }} />
            <Box>
              <Typography sx={{ fontWeight: 'bold', fontSize: '16px', color: '#FF9800' }}>Please Clear the Balance</Typography>
              <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>You cannot logout until all pending balances are cleared</Typography>
            </Box>
          </Box>
          <Box sx={{ p: 2, maxHeight: '50vh', overflowY: 'auto' }}>
            <TableContainer component={Paper} sx={{ bgcolor: '#0E1729', border: '1px solid #3a4a6b', borderRadius: 1 }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#1A2A4A' }}>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px' }}>Room</TableCell>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px' }}>Guest Name</TableCell>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px' }}>Company</TableCell>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px', textAlign: 'right' }}>Bill Amt</TableCell>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px', textAlign: 'right' }}>Paid</TableCell>
                    <TableCell sx={{ color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #3a4a6b', fontSize: '11px', textAlign: 'right' }}>Balance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pendingBalances.map((item, idx) => (
                    <TableRow key={item.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(255, 152, 0, 0.05)' } }}>
                      <TableCell sx={{ color: '#FF9800', fontWeight: 'bold', borderBottom: '1px solid #1A2A4A', fontSize: '12px' }}>{item.room_number}</TableCell>
                      <TableCell sx={{ color: '#fff', borderBottom: '1px solid #1A2A4A', fontSize: '12px' }}>{item.guest_name}</TableCell>
                      <TableCell sx={{ color: '#fff', borderBottom: '1px solid #1A2A4A', fontSize: '12px' }}>{item.company_name}</TableCell>
                      <TableCell sx={{ color: '#fff', borderBottom: '1px solid #1A2A4A', fontSize: '12px', textAlign: 'right' }}>₹{Number(item.bill_amt || item.total || 0).toFixed(0)}</TableCell>
                      <TableCell sx={{ color: '#4CAF50', borderBottom: '1px solid #1A2A4A', fontSize: '12px', textAlign: 'right' }}>₹{Number(item.pay || 0).toFixed(0)}</TableCell>
                      <TableCell sx={{ color: '#fed33d', fontWeight: 'bold', borderBottom: '1px solid #1A2A4A', fontSize: '12px', textAlign: 'right' }}>₹{Number(item.total_balance || item.balance || 0).toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
          <Box sx={{ p: 2, borderTop: '1px solid #3a4a6b', display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              onClick={() => setBalanceBlockOpen(false)}
              sx={{ color: '#8faac8', borderColor: '#3a4a6b', textTransform: 'none', fontSize: '12px' }}
            >
              Close
            </Button>
          </Box>
        </Paper>
      </Modal>


      {/* MAIN CONTENT AREA */}
      <Box
        component="main"
        ref={contentRef}
        sx={{
          flexGrow: 1,
          bgcolor: "#111C31",
          mt: isCheckoutMobilePage ? 0 : { xs: "60px", sm: "70px" },
          height: isCheckoutMobilePage ? "100vh" : { xs: "calc(100vh - 60px)", sm: "calc(100vh - 70px)" },
          width: { xs: "100%", sm: `calc(100% - ${SIDEBAR_WIDTH}px)` },
          overflowX: "auto", // Allow right side scroll
          overflowY: location.pathname === "/room-master" ? "hidden" : "auto",
          overscrollBehaviorY: "none",
          // pages set minHeight 100vh / calc(100vh - 50px), taller than this area (100vh - 70px), so an empty page
          // still scrolled a little and shook: the page box now fills exactly this area (padding inside it);
          // the scroll bar comes only when the data is really longer than the screen
          "& > *": { minHeight: "100% !important", boxSizing: "border-box !important" }
        }}
      >
        <Outlet />
      </Box>

      <CheckoutRequestsModal open={checkoutRequestsOpen} onClose={() => setCheckoutRequestsOpen(false)} />
      <AllOutCollectPopup />
      {/* AC OFF popup: rooms past check-out time, still checked in (Masters > AC OFF Alert) */}
      <AcAlertWatcher />
      {/* COLLECT ITEMS popup: room items still with rooms, inside each item's reminder time (Masters > Room Items) */}
      <RoomItemWatcher />
      <CustomerVisitsHistory open={guestHistoryOpen} onClose={() => setGuestHistoryOpen(false)} />
    </Box>
  );
}












