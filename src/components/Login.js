import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button, Box, Typography, CircularProgress, Modal, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper } from "@mui/material";
import { loginInitiate } from "../redux/actions/loginAction"; 
import { useNavigate } from "react-router-dom";
import API from "../API/API";
import { getImageUrl as fetchImageUrl } from "../utils/getImageUrl";
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import dayjs from "dayjs";
import {
  FIELD_BG, FIELD_BORDER, FIELD_SHADOW, FIELD_AUTOFILL, FIELD_ICON, LABEL_COLOR, PANEL_BG, PANEL_BORDER, headBar, glassBtn,
} from "./common/formTheme";
import { safeNum, getShiftRowValues, getShiftRowRoomNo } from "../utils/shiftRowValues";

// Same look as the Reservation Page (components/common/formTheme.js)
const LINE = '1px solid #2a5566';

const historyHeadCell = {
  bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'bold', fontSize: '12px',
  borderBottom: LINE, borderRight: LINE, whiteSpace: 'nowrap', py: 1, px: 1,
  '&:last-of-type': { borderRight: 'none' },
};
const historyCell = {
  color: '#fff', fontSize: '12px', borderBottom: LINE, borderRight: LINE, py: 0.75, px: 1,
  '&:last-of-type': { borderRight: 'none' },
};

const headTitleSx = { color: '#fff', fontSize: '15px', fontWeight: 500 };

// phone: taller boxes, 16px text (a smaller size makes iPhones zoom in on focus)
const fieldSx = {
  width: '100%', minWidth: 0, height: { xs: '42px', sm: '34px' }, boxSizing: 'border-box', px: 1.25, py: 0,
  background: FIELD_BG, border: FIELD_BORDER, boxShadow: FIELD_SHADOW, borderRadius: 0,
  color: '#fff', caretColor: '#fff', fontFamily: 'inherit', fontSize: { xs: '16px', sm: '14px' },
  outline: 'none', transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
  '&:focus:not([data-locked="true"])': { borderColor: '#3ff0f0', boxShadow: `${FIELD_SHADOW}, 0 0 0 2px rgba(63,240,240,0.18)` },
  '&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus, &:-webkit-autofill:active': {
    WebkitBoxShadow: `0 0 0 1000px ${FIELD_AUTOFILL} inset !important`,
    WebkitTextFillColor: '#ffffff !important',
    caretColor: '#ffffff !important',
  },
};
// login boxes show exactly what is typed (index.css makes every input uppercase)
const loginFieldSx = { ...fieldSx, textTransform: 'none !important' };
const labelSx = { color: LABEL_COLOR, fontSize: { xs: '13px', sm: '12px' }, lineHeight: '20px', mb: 0.25, display: 'block' };
const actionBtn = (c) => ({ ...glassBtn(c), flex: 1, height: { xs: '44px', sm: '36px' }, fontSize: { xs: '15px', sm: '13px' } });

export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { loading, error, isLoggedIn } = useSelector((state) => state.login || {});

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [userFocused, setUserFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  const [tallyData, setTallyData] = useState(null);
  const [hotelData, setHotelData] = useState(null);
  
  const [actualCash, setActualCash] = useState("");
  const [actualUpi, setActualUpi] = useState("");
  const [actualCard, setActualCard] = useState("");
  const [actualBalance, setActualBalance] = useState("");
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [showAdminMode, setShowAdminMode] = useState(false);
  const [continuePreviousShift, setContinuePreviousShift] = useState(false);
  const [now, setNow] = useState(dayjs());

  const getImageUrl = (path) => fetchImageUrl(path);

  // Live date & time for the header
  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchHotel = async () => {
      try {
        const api = new API();
        const res = await api.get("api/hotels");
        if (res && res.data) {
          const list = res.data.data || res.data || [];
          if (list.length > 0) setHotelData(list[0]);
        }
      } catch (err) { console.error("Hotel fetch err:", err); }
    };
    fetchHotel();

    const fetchTally = async () => {
      try {
        const api = new API();
        const response = await api.get('api/shifts/pending-tally', null, true);
        const resData = response.data?.data || response.data;
          if (resData && (resData.requires_tally || resData.shift_id)) {
            setTallyData(resData);
            // Balance is typed by the user like Cash / UPI / Card (not pre-filled with the expected amount)
            setActualBalance("");
          } else {
            setTallyData(null);
          }
      } catch (err) {
        console.error("Error fetching tally info:", err);
        setTallyData(null);
      }
    };
    fetchTally();
  }, []);

  useEffect(() => {
    const checkUser = async () => {
      if (!username) return;
      try {
        const api = new API();
        // Check role and previous shift status
        const [shiftRes, roleRes] = await Promise.all([
          api.get(`api/shifts/check-previous-user?username=${username}`, null, true),
          api.get(`api/users/check-admin-role?username=${username}`, null, true)
        ]);

        const shiftData = shiftRes.data;
        const roleData = roleRes.data;

        // Set shift status
        if (shiftData.is_previous_user) {
          setContinuePreviousShift(true);
        } else {
          setContinuePreviousShift(false);
        }

        // Set admin mode based on role
        if (roleData.role === "superadmin" || roleData.role === "admin") {
          setShowAdminMode(true);
        } else {
          setShowAdminMode(false);
        }
      } catch (err) { 
        console.error("Auth check err:", err);
      }
    };
    const timer = setTimeout(checkUser, 600);
    return () => clearTimeout(timer);
  }, [username]);


  const handleSubmit = (e) => {
    e.preventDefault();

    if (tallyData && !showAdminMode && !continuePreviousShift) {
      const expectedCash = Math.round((Number(tallyData.expected_cash) || 0) * 100) / 100;
      const enteredCash = Math.round((Number(actualCash) || 0) * 100) / 100;
      const expectedUpi = Math.round((Number(tallyData.expected_upi) || 0) * 100) / 100;
      const enteredUpi = Math.round((Number(actualUpi) || 0) * 100) / 100;
      const expectedCard = Math.round((Number(tallyData.expected_card) || 0) * 100) / 100;
      const enteredCard = Math.round((Number(actualCard) || 0) * 100) / 100;
      const expectedBalance = Math.round((Number(tallyData.expected_balance) || 0) * 100) / 100;
      const enteredBalance = Math.round((Number(actualBalance) || 0) * 100) / 100;

      if (enteredCash !== expectedCash || enteredUpi !== expectedUpi || enteredCard !== expectedCard || enteredBalance !== expectedBalance) {
        alert("Amounts do not tally! Please enter correct actual amounts to match the expected values.");
        return;
      }
    }

    const credentials = { 
      username, 
      password,
      continue_previous_shift: continuePreviousShift,
      is_admin_login: !!showAdminMode,
      ...(tallyData && !showAdminMode && !continuePreviousShift && {
        tally_data: {
          shift_id: tallyData.shift_id,
          actual_cash: Number(actualCash) || 0,
          actual_upi: Number(actualUpi) || 0,
          actual_card: Number(actualCard) || 0,
          actual_balance: Number(actualBalance) || 0  
        }
      })
    };

    dispatch(loginInitiate(credentials, navigate)); 
  };

  const handleExit = () => {
    window.location.reload();
  };

  // History rows: newest first, with the same display values as User Shift. Only rows that carry money
  // with a pay mode (payment / advance, credit, refund) or a pending balance. Audit rows (plain Check In) and
  // settled checkouts (no balance, no pay mode: the stay's earlier payments) are left out
  const historyRows = (Array.isArray(tallyData?.transactions) ? tallyData.transactions : [])
    .slice()
    .sort((a, b) => new Date(b.created_at || b.action_time || 0) - new Date(a.created_at || a.action_time || 0))
    .map((tx) => {
      const values = getShiftRowValues({ ...tx, paid_so_far: null }); // tally: only the amount received in this payment
      let payAmt = values.rowPayment > 0 ? values.rowPayment : values.rowAdvance;
      let payMode = values.displayPayMode || "";
      const refund = safeNum(tx.refund);
      const credit = safeNum(tx.credit);
      if (refund > 0) {
        payAmt = refund;
        payMode = (tx.pay_mode || tx.old_pay_mode || tx.bank || "CASH");
      } else if (payAmt <= 0 && credit > 0) {
        payAmt = credit;
        payMode = "CREDIT";
      }
      return { tx, values, payAmt, payMode };
    })
    .filter((r) => (r.payAmt > 0 && String(r.payMode).trim() !== "") || r.values.rowBalance > 0);

  const showTally = !!tallyData && !continuePreviousShift;

  return (
    <Box sx={{
      minHeight: "100dvh", boxSizing: "border-box", bgcolor: "#0E1729", display: "flex", justifyContent: "center",
      alignItems: { xs: "flex-start", sm: "center" }, p: { xs: 1, sm: 2 },
    }}>
      <Box sx={{ width: "100%", maxWidth: { xs: 480, md: 860 }, bgcolor: PANEL_BG, border: PANEL_BORDER, color: "#e0e6f0", overflow: "hidden" }}>
        {/* Header */}
        <Box sx={{ ...headBar, py: { xs: 1, sm: 0.75 }, px: 2, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
          <Typography sx={headTitleSx}>Login Page</Typography>
          <Typography sx={{ color: "#fff", fontSize: "13px", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
            {now.format("DD-MM-YYYY")}&nbsp;&nbsp;{now.format("hh:mm A")}
          </Typography>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" } }}>
          {/* Left Side (Login Info) */}
          <Box component="form" onSubmit={handleSubmit} autoComplete="off"
            sx={{
              p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", justifyContent: "center",
              // desktop: narrower boxes / buttons, centred in the panel (phone stays full width)
              "& > *": { width: "100%", maxWidth: { md: 280 }, mx: "auto", boxSizing: "border-box" },
            }}>
            {hotelData && (
              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", mb: { xs: 2, sm: 3 } }}>
                <Typography component="h1" sx={{ color: "#fff", fontSize: { xs: "20px", sm: "22px" }, fontWeight: 600, textAlign: "center", letterSpacing: "1px", textTransform: "uppercase" }}>
                  {hotelData.name}
                </Typography>
                <Box sx={{ width: "60px", height: "2px", bgcolor: "#3ff0f0", mt: 0.75 }} />
              </Box>
            )}

            <Box sx={{ mb: 1.5 }}>
              <Typography component="label" htmlFor="hms-login-user" sx={labelSx}>User Name</Typography>
              <Box
                component="input"
                required
                // no browser suggestions / saved logins: the field stays read-only until it is clicked
                id="hms-login-user"
                name="hms-login-user"
                autoComplete="off"
                autoCapitalize="none"
                readOnly={!userFocused}
                onFocus={() => setUserFocused(true)}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                sx={loginFieldSx}
              />
            </Box>

            <Box sx={{ mb: 2.5 }}>
              <Typography component="label" htmlFor="hms-login-pass" sx={labelSx}>Password</Typography>
              <Box sx={{ position: "relative" }}>
                <Box
                  component="input"
                  required
                  type={showPassword ? "text" : "password"}
                  id="hms-login-pass"
                  name="hms-login-pass"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  readOnly={!passFocused}
                  onFocus={() => setPassFocused(true)}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  sx={{ ...loginFieldSx, pr: "44px" }}
                />
                {/* eye: show / hide the password */}
                <Box
                  component="button"
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((v) => !v)}
                  title={showPassword ? "Hide password" : "Show password"}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  sx={{
                    position: "absolute", right: 0, top: 0, bottom: 0, width: 42, p: 0, border: 0, background: "none",
                    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: FIELD_ICON,
                    "&:hover": { color: "#fff" }, "&:focus-visible": { outline: "2px solid #3ff0f0", outlineOffset: "-3px" },
                  }}
                >
                  {showPassword ? <VisibilityOffIcon sx={{ fontSize: 20 }} /> : <VisibilityIcon sx={{ fontSize: 20 }} />}
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: "flex", gap: 1 }}>
              <Button onClick={handleExit} sx={actionBtn("#ff0000")}>Exit</Button>
              <Button type="submit" disabled={loading} sx={actionBtn("#00be0d")}>
                {loading ? <CircularProgress size={18} color="inherit" /> : "Login"}
              </Button>
            </Box>

            {error && (
              <Typography role="alert" sx={{ mt: 1.5, px: 1.25, py: 0.75, fontSize: "13px", color: "#ff9b9b", bgcolor: "rgba(255,107,107,0.1)", border: "1px solid rgba(255,107,107,0.35)" }}>
                {error}
              </Typography>
            )}
            {isLoggedIn && (
              <Typography sx={{ mt: 1.5, fontSize: "13px", color: "#4ade80" }}>
                Logged in successfully ✅
              </Typography>
            )}
          </Box>

          {/* Right Side (Tally / Info Panel) */}
          <Box sx={{ p: { xs: 2, sm: 3 }, borderLeft: { md: LINE }, borderTop: { xs: LINE, md: "none" } }}>
            {showTally ? (
              <>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1.5 }}>
                  <Typography sx={{ color: "#ffb454", fontSize: "13px", fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
                    Shift Closing User Name : {tallyData.previous_user}
                  </Typography>
                  <Button onClick={() => setIsHistoryModalOpen(true)} sx={{ ...glassBtn("#0eceff"), height: { xs: "36px", sm: "30px" }, flexShrink: 0 }}>
                    History
                  </Button>
                </Box>

                <TallyRow label="CASH" expected={tallyData.expected_cash} actual={actualCash} setActual={setActualCash} readonly={showAdminMode} />
                <TallyRow label="UPI" expected={tallyData.expected_upi} actual={actualUpi} setActual={setActualUpi} readonly={showAdminMode} />
                <TallyRow label="CARD" expected={tallyData.expected_card} actual={actualCard} setActual={setActualCard} readonly={showAdminMode} />
                <TallyRow label="BANK" expected={tallyData.expected_bank || 0} actual={tallyData.expected_bank || 0} expectedColor="#7fd15a" readonly />
                <TallyRow label="CHEQUE" expected={tallyData.expected_cheque || 0} actual={tallyData.expected_cheque || 0} expectedColor="#7fd15a" readonly />
                <TallyRow label="CREDIT" expected={tallyData.expected_credit || 0} actual={tallyData.expected_credit || 0} expectedColor="#7fd15a" readonly />
                <TallyRow label="BALANCE" expected={tallyData.expected_balance || 0} actual={actualBalance} setActual={setActualBalance} expectedColor="#ff6262" readonly={showAdminMode} />
                <TallyRow label="REFUND" expected={tallyData.expected_refund || 0} actual={tallyData.expected_refund || 0} expectedColor="#7fd15a" readonly />
              </>
            ) : (
              <Box sx={{ height: "100%", minHeight: { xs: 0, md: 280 }, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
                <Typography sx={{ color: "#b5d3e3", fontWeight: 600, fontSize: "15px", mb: 0.5, display: { xs: "none", md: "block" } }}>
                  {hotelData?.name || "HOTEL MANAGEMENT"}
                </Typography>
                <Typography sx={{ color: LABEL_COLOR, fontSize: "13px" }}>
                  {showAdminMode ? "Admin Direct Login Mode" : "No Pending Shift Tally Required"}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* History Modal */}
      <Modal
        open={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 1, sm: 2 } }}
      >
        <Box sx={{
          width: '100%', maxWidth: 1100, maxHeight: '90vh', display: 'flex', flexDirection: 'column',
          bgcolor: PANEL_BG, border: PANEL_BORDER, borderRadius: 0, outline: 'none', overflow: 'hidden'
        }}>
          <Box sx={{ ...headBar, py: 1, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
            <Typography sx={headTitleSx}>
              SHIFT HISTORY{tallyData?.previous_user ? ` : ${tallyData.previous_user}` : ''}
            </Typography>
            <CloseIcon onClick={() => setIsHistoryModalOpen(false)} sx={{ color: '#fff', cursor: 'pointer' }} />
          </Box>
          {/* Only the table scrolls; the header bar stays on top */}
          <TableContainer component={Paper} sx={{
            flex: 1, minHeight: 0, overflow: 'auto', bgcolor: 'transparent', boxShadow: 'none', borderRadius: 0,
            '&::-webkit-scrollbar': { height: '8px', width: '8px' },
            '&::-webkit-scrollbar-track': { bgcolor: '#081627' },
            '&::-webkit-scrollbar-thumb': { bgcolor: '#2c6f8e' },
          }}>
            <Table size="small" stickyHeader sx={{ minWidth: 900 }}>
              <TableHead>
                <TableRow>
                  {[
                    ['Room No', 'center'], ['Company Name', 'left'], ['Guest Name', 'left'], ['Gross Amt', 'right'],
                    ['Payment Type', 'left'], ['Pay Amt', 'right'], ['Pay Mode', 'center'], ['Balance', 'right'], ['Time', 'center'],
                  ].map(([head, align]) => (
                    <TableCell key={head} align={align} sx={historyHeadCell}>{head}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {historyRows.length > 0 ? (
                  historyRows.map(({ tx, values, payAmt, payMode }, idx) => {
                    const isRefund = (tx.payment_type || tx.status || '').toUpperCase() === 'REFUND';
                    const typeLabel = isRefund
                      ? `Refund (${(tx.pay_mode || tx.old_pay_mode || tx.bank || 'CASH').toUpperCase()})`
                      : (tx.payment_type || tx.status || '');
                    return (
                      <TableRow key={tx.unique_key || tx.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(44, 111, 142, 0.2)' } }}>
                        <TableCell align="center" sx={historyCell}>{getShiftRowRoomNo(tx, values)}</TableCell>
                        <TableCell sx={historyCell}>{tx.company_name || ''}</TableCell>
                        <TableCell sx={historyCell}>
                          {(tx.adv_type || '').toUpperCase() === 'MAINTENANCE' ? (tx.status || '').toUpperCase() : (tx.check_in_guest_name || tx.guest_name || '')}
                        </TableCell>
                        <TableCell align="right" sx={historyCell}>{safeNum(values.rowGross).toFixed(2)}</TableCell>
                        <TableCell sx={historyCell}>{String(typeLabel).toUpperCase()}</TableCell>
                        <TableCell align="right" sx={historyCell}>{safeNum(payAmt).toFixed(2)}</TableCell>
                        <TableCell align="center" sx={historyCell}>{String(payMode).toUpperCase()}</TableCell>
                        <TableCell align="right" sx={{ ...historyCell, color: values.rowBalance > 0 ? '#ff6262' : '#fff' }}>
                          {safeNum(values.rowBalance).toFixed(2)}
                        </TableCell>
                        <TableCell align="center" sx={{ ...historyCell, whiteSpace: 'nowrap' }}>
                          {tx.created_at ? dayjs(tx.created_at).format('DD-MM-YYYY hh:mm A') : (tx.entry_date_time || '')}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow><TableCell colSpan={9} align="center" sx={{ color: LABEL_COLOR, py: 4, borderBottom: 'none' }}>No records with amounts</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Modal>
    </Box>
  );
}

// label | expected amount | amount typed by the user (locked rows repeat the expected amount)
const TallyRow = ({ label, expected, actual, setActual, expectedColor = "#fff", readonly = false }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "68px minmax(0, 1fr) minmax(0, 1fr)", columnGap: 1, alignItems: "center", mb: 1 }}>
    <Typography sx={{ color: LABEL_COLOR, fontSize: { xs: "13px", sm: "12px" } }}>{label}</Typography>
    <Box sx={{ ...fieldSx, color: expectedColor, display: "flex", alignItems: "center", fontVariantNumeric: "tabular-nums" }}>
      {expected !== undefined && expected !== null ? Number(expected).toLocaleString() : ""}
    </Box>
    <Box
      component="input"
      aria-label={`${label} actual amount`}
      inputMode="decimal"
      readOnly={readonly}
      data-locked={readonly}
      value={readonly ? (actual !== undefined && actual !== null ? Number(actual).toLocaleString() : "") : actual}
      onChange={(e) => setActual && setActual(e.target.value)}
      sx={{ ...fieldSx, fontVariantNumeric: "tabular-nums", '&[data-locked="true"]': { opacity: 0.7 } }}
    />
  </Box>
);
