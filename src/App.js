import React, { useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, Outlet, useLocation, Navigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { AppBar, Toolbar, Button, Container, Typography, Box } from "@mui/material";

import Login from "./components/Login";
import Register from "./components/Register";
import ProtectedRoute from "./components/ProtectedRoute";
// import Dashboard from "./pages/dashboard/FullDashboard";
import MasterLayout from "./components/MasterLayout";
import MastersPage from "./components/MastersPage";
import ReservationForm from "./pages/ReservationForm";
import CheckinForm from "./pages/CheckinForm";
import { ConfirmHost } from "./components/common/ConfirmDialog";
import CheckinUpdate from "./pages/CheckinUpdate";
import RoomMaster from "./pages/RoomMaster";
import RoomShift from "./pages/RoomShift";
import RoomMaintenance from "./pages/RoomMaintenance";
import CreateRoomMaintenance from "./pages/CreateRoomMaintenance";
import UpdateRoomMaintenance from "./pages/UpdateRoomMaintenance";
import MistakeShift from "./pages/MistakeShift";
import MistakeGuest from "./pages/MistakeGuest";
import AdditionalServices from "./pages/AdditionalServices";
import DayAmountTransactions from "./pages/DayAmountTransactions";
import ExpensesDetails from "./pages/ExpensesDetails";
import ExpensesReport from "./pages/reports/ExpensesReport";
import AdvanceDataReport from "./pages/AdvanceDataReport";
import VisitingPurposeMaster from "./pages/VisitingPurposeMaster";
import RoomAdvance from "./pages/RoomAdvance";
import CheckoutForm from "./pages/CheckoutForm";
import MobileAppMenu from "./pages/mobile/MobileAppMenu";
import MobileDayAmountTransactions from "./pages/mobile/MobileDayAmountTransactions";
import MobileInvoice from "./pages/mobile/MobileInvoice";
import MobileDayTransactionList from "./pages/mobile/MobileDayTransactionList";
import MobileCustomerVisits from "./pages/mobile/MobileCustomerVisits";
import MobileReservationAdvance from "./pages/mobile/MobileReservationAdvance";
import MobileUserDateWiseReport from "./pages/mobile/MobileUserDateWiseReport";
import MobileExpenses from "./pages/mobile/MobileExpenses";
import MobileExpensesReport from "./pages/mobile/MobileExpensesReport";
import InvoiceModification from "./pages/InvoiceModification";
import EarlyCheckinCharges from "./pages/EarlyCheckinCharges";
import CreditReport from "./pages/reports/CreditReport";
import RoomLedgerReport from "./pages/reports/RoomLedgerReport";
import GuestMovementReport from "./pages/reports/GuestMovementReport";
import StockManagement from "./pages/stock/StockManagement";
import EmployeeDetails from "./pages/attendance/EmployeeDetails";
import AttendanceReport from "./pages/attendance/AttendanceReport";
import InOutTimeReport from "./pages/attendance/InOutTimeReport";
import MonthlyAttendance from "./pages/attendance/MonthlyAttendance";
import LeaveRequests from "./pages/attendance/LeaveRequests";
import StaffAttendance from "./pages/attendance/StaffAttendance";
import GuestSummaryReport from "./pages/reports/GuestSummaryReport";
import RefundReport from "./pages/reports/RefundReport";
import ReservationDataReport from "./pages/reports/ReservationDataReport";
import ReservationAdvanceDateReport from "./pages/reports/ReservationAdvanceDateReport";
import CreditClearanceReport from "./pages/reports/CreditClearanceReport";
import CreditPaymentsReport from "./pages/reports/CreditPaymentsReport";
import PaymentReceiptsReport from "./pages/reports/PaymentReceiptsReport";
import ReservationHistory from "./pages/reports/ReservationHistory";import AmountMonthWisePaymentReport from "./pages/reports/AmountMonthWisePaymentReport";
import AmountDateWiseUPIPaymentReport from "./pages/reports/AmountDateWiseUPIPaymentReport";
import MaintenanceReport from "./pages/reports/MaintenanceReport";
import OccupancyReport from "./pages/reports/OccupancyReport";
import OccupancyCalendarReport from "./pages/reports/OccupancyCalendarReport";
import PresentOccupiedReport from "./pages/reports/PresentOccupiedReport";
import BreakfastPlanReport from "./pages/reports/BreakfastPlanReport";
import ComplimentaryBreakfastReport from "./pages/reports/ComplimentaryBreakfastReport";
import BulkRoomCheckout from "./pages/BulkRoomCheckout";
import InvoiceDataReport from "./pages/reports/InvoiceDataReport";
import AdditionalServiceReport from "./pages/reports/AdditionalServiceReport";
import BeveragesReport from "./pages/reports/BeveragesReport";
import PendingRoomItemsReport from "./pages/reports/PendingRoomItemsReport";
import UserDateWiseEntryReport from "./pages/reports/UserDateWiseEntryReport";
import PresentRoomsPendingReport from "./pages/reports/PresentRoomsPendingReport";
import AuditReport from "./pages/reports/AuditReport";
import OldSummaryReport from "./pages/reports/OldSummaryReport";
import BusinessReport from "./pages/reports/BusinessReport";
import ArrReport from "./pages/reports/ArrReport";
import LowPriceApprovalReport from "./pages/reports/LowPriceApprovalReport";
import LowPriceDataReport from "./pages/reports/LowPriceDataReport";
import UserManagement from "./pages/UserManagement";
import ShiftHistory from "./pages/ShiftHistory";
import GuestImages from "./pages/id_proofs/GuestImages";
import SavedSubmissions from "./pages/id_proofs/SavedSubmissions";

import { logoutUser } from "./redux/actions/loginAction";
import { LOGOUT_USER } from "./redux/actions/actionTypes";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { createTheme, ThemeProvider } from "@mui/material/styles";

const theme = createTheme({
  components: {
    MuiTextField: {
      defaultProps: {
        inputProps: {
          style: { textTransform: "uppercase" },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        input: {
          textTransform: "uppercase",
        },
      },
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

// ── Auto-logout after 1 minute of mouse inactivity ───────────────────────────
const IDLE_TIMEOUT_MS = 100 * 60 * 1000; // 10 minutes

function IdleLogoutWatcher() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoggedIn } = useSelector((state) => state.login || {});

  // Keep refs so setTimeout callback always has the latest values (no stale closures)
  const navigateRef = useRef(navigate);
  const dispatchRef = useRef(dispatch);
  const timerRef = useRef(null);
  const isLoggedInRef = useRef(isLoggedIn);

  useEffect(() => { navigateRef.current = navigate; }, [navigate]);
  useEffect(() => { dispatchRef.current = dispatch; }, [dispatch]);
  useEffect(() => { isLoggedInRef.current = isLoggedIn; }, [isLoggedIn]);

  useEffect(() => {
    // Direct, synchronous logout — no API calls that could fail
    const doLogout = () => {
      if (!isLoggedInRef.current) return;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("user_name");
      localStorage.removeItem("role");
      dispatchRef.current({ type: LOGOUT_USER });
      navigateRef.current("/login", { replace: true });
    };

    const startTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(doLogout, IDLE_TIMEOUT_MS);
    };

    // Reset the countdown every time the mouse moves
    const onMouseMove = () => startTimer();

    if (isLoggedIn) {
      startTimer();                                         // begin countdown on login
      document.addEventListener("mousemove", onMouseMove); // reset on movement
    } else {
      // Logged out — clear any running timer and remove listener
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      document.removeEventListener("mousemove", onMouseMove);
    }

    return () => {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      document.removeEventListener("mousemove", onMouseMove);
    };
  }, [isLoggedIn]); // re-runs only when login state changes

  return null;
}
// ─────────────────────────────────────────────────────────────────────────────

// Pages hidden from the "user" role: a user opening the address directly goes back to the dashboard
function AdminOnly({ children }) {
  const role = (localStorage.getItem("role") || "").toLowerCase();
  return role === "user" ? <Navigate to="/room-master" replace /> : children;
}

// Login / Register only for logged-out users: a logged-in user (e.g. pressing Back) goes to the dashboard
function PublicOnly({ children }) {
  const { isLoggedIn } = useSelector((state) => state.login || {});
  return isLoggedIn && localStorage.getItem("token") ? <Navigate to="/room-master" replace /> : children;
}

function TopBar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoggedIn } = useSelector((state) => state.login || {});

  const handleLogout = () => {
    localStorage.removeItem("token");
    dispatch(logoutUser());
    navigate("/login", { replace: true });
  };

  return (
    <AppBar position="static" color="primary">
      <Toolbar>
        <Typography variant="h6" sx={{ mr: 2 }}>
          Hotel Management
        </Typography>

        <Box sx={{ flexGrow: 1 }} />

        {!isLoggedIn ? (
          <>
            <Button color="inherit" component={Link} to="/login">
              Login
            </Button>
            <Button color="inherit" component={Link} to="/register">
              Register
            </Button>
          </>
        ) : (
          <>
            <Button color="inherit" onClick={handleLogout}>
              Logout
            </Button>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}

function PublicLayout() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#fff" }}>
      <Outlet />
    </Box>
  );
}


export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <Router>
        <ScrollToTop />
        <IdleLogoutWatcher />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
          </Route>

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Navigate to="/room-master" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Navigate to="/room-master" replace />
              </ProtectedRoute>
            }
          />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MasterLayout />
              </ProtectedRoute>
            }
          >
            <Route path="masters-page" element={<MastersPage />} />
            <Route path="reservation-form" element={<ReservationForm />} />
            <Route path="checkin-form" element={<CheckinForm />} />
            <Route path="checkin-update/:id" element={<CheckinUpdate />} />
            <Route path="checkin-update" element={<CheckinUpdate />} />
            <Route path="checkout-form/:id" element={<CheckoutForm />} />
            <Route path="checkout-form" element={<CheckoutForm />} />
            <Route path="mobile-app" element={<MobileAppMenu />} />
            <Route path="mobile-app/day-amount-transactions" element={<MobileDayAmountTransactions />} />
            <Route path="mobile-app/day-sheet" element={<MobileDayAmountTransactions />} />
            <Route path="mobile-app/day-transaction-list" element={<MobileDayTransactionList />} />
            <Route path="mobile-app/user-date-wise-report" element={<MobileUserDateWiseReport />} />
            <Route path="mobile-app/invoice" element={<MobileInvoice />} />
            <Route path="mobile-app/customer-visits" element={<MobileCustomerVisits />} />
            <Route path="mobile-app/reservation-advance" element={<MobileReservationAdvance />} />
            <Route path="mobile-app/expenses" element={<MobileExpenses />} />
            <Route path="mobile-app/expenses-report" element={<MobileExpensesReport />} />
            <Route path="room-master" element={<RoomMaster />} />
            <Route path="room-shift" element={<RoomShift />} />
            <Route path="room-maintenance" element={<RoomMaintenance />} />
            <Route path="create-maintenance" element={<CreateRoomMaintenance />} />
            <Route path="update-maintenance" element={<UpdateRoomMaintenance />} />
            <Route path="mistake-shift/:id" element={<MistakeShift />} />
            <Route path="mistake-guest/:id" element={<MistakeGuest />} />
            <Route path="additional-services" element={<AdditionalServices />} />
            <Route path="day-amount-transactions" element={<DayAmountTransactions />} />
            <Route path="expenses-details" element={<ExpensesDetails />} />
            {/* phone: the mobile page, also when opened from the side menu */}
            <Route path="expenses-report" element={window.innerWidth <= 600 ? <MobileExpensesReport /> : <ExpensesReport />} />
            <Route path="advance-data-report" element={<AdvanceDataReport />} />
            <Route path="credit-report" element={<CreditReport />} />
            <Route path="room-status-report" element={<RoomLedgerReport />} />
            <Route path="guest-movement-report" element={<GuestMovementReport />} />
            <Route path="stock" element={<StockManagement />} />
            <Route path="employees" element={<EmployeeDetails />} />
            <Route path="attendance-report" element={<AttendanceReport />} />
            <Route path="in-out-time-report" element={<InOutTimeReport />} />
            <Route path="monthly-attendance" element={<MonthlyAttendance />} />
            <Route path="leave-requests" element={<LeaveRequests />} />
            <Route path="staff-attendance" element={<StaffAttendance />} />
            <Route path="stock-in-entry" element={<StockManagement />} />
            <Route path="guest-summary-report" element={<AdminOnly><GuestSummaryReport /></AdminOnly>} />
            <Route path="refund-report" element={<RefundReport />} />
            <Route path="reservation-data-report" element={<ReservationDataReport />} />
            <Route path="reservation-advance-date-report" element={<ReservationAdvanceDateReport />} />
            <Route path="credit-clearance" element={<CreditClearanceReport />} />
            <Route path="credit-payments-report" element={<CreditPaymentsReport />} />
            <Route path="payment-receipts-report" element={<PaymentReceiptsReport />} />
            <Route path="reservation-history" element={<ReservationHistory />} />
            <Route path="amount-month-wise-report" element={<AmountMonthWisePaymentReport />} />
            <Route path="amount-date-wise-upi-report" element={<AmountDateWiseUPIPaymentReport />} />
            <Route path="maintenance-report" element={<MaintenanceReport />} />
            <Route path="occupancy-report" element={<OccupancyReport />} />
            <Route path="occupancy-calendar" element={<OccupancyCalendarReport />} />
            <Route path="present-occupied-data" element={<PresentOccupiedReport />} />
            <Route path="breakfast-plan-report" element={<BreakfastPlanReport />} />
            <Route path="complimentary-breakfast" element={<ComplimentaryBreakfastReport />} />
            <Route path="bulk-rooms" element={<AdminOnly><BulkRoomCheckout /></AdminOnly>} />
            <Route path="invoice-data-report" element={<InvoiceDataReport />} />
            <Route path="additional-service-report" element={<AdditionalServiceReport />} />
            <Route path="beverages-report" element={<BeveragesReport />} />
            <Route path="room-items-report" element={<PendingRoomItemsReport />} />
            <Route path="user-date-wise-entry-report" element={<UserDateWiseEntryReport />} />
            <Route path="present-rooms-pending" element={<PresentRoomsPendingReport />} />
            <Route path="audit-report" element={<AuditReport />} />
            <Route path="old-summary-report" element={<OldSummaryReport />} />
            <Route path="business-report" element={<BusinessReport />} />
            <Route path="arr-report" element={<ArrReport />} />
            <Route path="low-rate-approval-report" element={<LowPriceApprovalReport />} />
            <Route path="low-price-data-report" element={<LowPriceDataReport />} />
            <Route path="user-management" element={<UserManagement />} />
            <Route path="shift-history" element={<ShiftHistory />} />
            <Route path="visiting-purpose-master" element={<VisitingPurposeMaster />} />

            <Route path="room-advance" element={<RoomAdvance />} />
            <Route path="early-checkin" element={<EarlyCheckinCharges />} />
            <Route path="invoice-modification/:id" element={<InvoiceModification />} />
            <Route path="invoice-modification" element={<InvoiceModification />} />
            <Route path="id-proofs" element={<AdminOnly><GuestImages /></AdminOnly>} />
            <Route path="guest-images" element={<AdminOnly><GuestImages /></AdminOnly>} />
            <Route path="saved-submissions" element={<SavedSubmissions />} />
          </Route>

          <Route path="*" element={<Login />} />
        </Routes>
      </Router>
      <ConfirmHost />
      <ToastContainer position="top-right" autoClose={3000} />
      {/* alerts shown in the middle of the screen */}
      <ToastContainer containerId="center" position="top-center" style={{ top: "42%" }} />
    </ThemeProvider>
  );
}
