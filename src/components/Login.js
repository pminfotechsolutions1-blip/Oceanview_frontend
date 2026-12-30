import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button, Box, Typography, CircularProgress, Grid, Modal, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper } from "@mui/material";
import { loginInitiate } from "../redux/actions/loginAction"; 
import { useNavigate } from "react-router-dom";
import API from "../API/API";
import { getImageUrl as fetchImageUrl } from "../utils/getImageUrl";
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import dayjs from "dayjs";
import { safeNum, getShiftRowValues, getShiftRowRoomNo } from "../utils/shiftRowValues";

const historyHeadCell = {
  bgcolor: '#070E1A', color: '#7BA8D5', fontWeight: 'bold', fontSize: '12px',
  borderBottom: '1px solid #1B3151', borderRight: '1px solid #1B3151', whiteSpace: 'nowrap', py: 1, px: 1,
  '&:last-of-type': { borderRight: 'none' },
};
const historyCell = {
  color: '#fff', fontSize: '12px', borderBottom: '1px solid #1B3151', borderRight: '1px solid #1B3151', py: 0.75, px: 1,
  '&:last-of-type': { borderRight: 'none' },
};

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

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#0E1729", display: "flex", alignItems: "center", justifyContent: "center", p: { xs: 1, sm: 2 } }}>
      <Box sx={{ 
        width: "100%", 
        maxWidth: 900, 
        bgcolor: "#03070E", 
        fontFamily: "sans-serif",
        border: "1px solid #1B3151",
        borderRadius: "0px",
        overflow: "hidden"
      }}>
        {/* Header */}
        <Box sx={{ bgcolor: "#203759", py: 1.5, px: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography sx={{ color: "#8AAADE", fontWeight: "bold" }}>
            LOGIN PAGE
          </Typography>
          <Typography sx={{ color: "#8AAADE", fontWeight: "bold", fontSize: { xs: "13px", sm: "15px" } }}>
            {now.format("DD-MM-YYYY")}&nbsp;&nbsp;{now.format("hh:mm A")}
          </Typography>
        </Box>

        <Grid container>
          {/* Left Side (Login Info) */}
          <Grid item xs={12} md={5}>

            <Box component="form" onSubmit={handleSubmit} autoComplete="off" sx={{ p: { xs: 2.5, sm: 4 }, height: "100%", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              
              {hotelData && (
                <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", mb: 4, mt: -1 }}>
                  <Typography sx={{ color: "#fff", fontSize: "20px", fontWeight: "bold", textAlign: "center", letterSpacing: "1px", textTransform: "uppercase" }}>
                    {hotelData.name}
                  </Typography>
                  <Box sx={{ width: "60px", height: "3px", bgcolor: "#4B90FC", mt: 1, borderRadius: "2px" }} />
                </Box>
              )}

              <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                <Typography sx={{ color: "#7BA8D5", width: { xs: 80, sm: 90 }, flexShrink: 0, fontWeight: "bold", fontSize: { xs: "13px", sm: "14px" } }}>User Name</Typography>
                <Box 
                  component="input"
                  required
                  // no browser suggestions / saved logins: the field stays read-only until it is clicked
                  name="hms-login-user"
                  autoComplete="off"
                  readOnly={!userFocused}
                  onFocus={() => setUserFocused(true)}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  sx={{
                    // show exactly what is typed (index.css makes every input uppercase)
                    textTransform: "none !important",
                    flex: 1,
                    bgcolor: "#070E1A", 
                    border: "1px solid #1B3151", 
                    color: "#fff", 
                    p: 1, 
                    outline: "none",
                    fontSize: "14px",
                    height: "35px",
                    boxSizing: "border-box",
                    caretColor: "#fff",
                    "&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus, &:-webkit-autofill:active": {
                      WebkitBoxShadow: "0 0 0 1000px #070E1A inset !important",
                      WebkitTextFillColor: "#ffffff !important",
                      caretColor: "#ffffff !important",
                      transition: "background-color 5000s ease-in-out 0s",
                    }
                  }}
                />
              </Box>

              <Box sx={{ display: "flex", alignItems: "center", mb: 4 }}>
                <Typography sx={{ color: "#7BA8D5", width: { xs: 80, sm: 90 }, flexShrink: 0, fontWeight: "bold", fontSize: { xs: "13px", sm: "14px" } }}>Password</Typography>
                <Box sx={{ flex: 1, position: "relative", display: "flex" }}>
                <Box
                  component="input"
                  required
                  type={showPassword ? "text" : "password"}
                  name="hms-login-pass"
                  autoComplete="new-password"
                  readOnly={!passFocused}
                  onFocus={() => setPassFocused(true)}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  sx={{
                    textTransform: "none !important",
                    flex: 1,
                    width: "100%",
                    pr: "36px !important",
                    bgcolor: "#070E1A", 
                    border: "1px solid #1B3151", 
                    color: "#fff", 
                    p: 1, 
                    outline: "none",
                    fontSize: "14px",
                    height: "35px",
                    boxSizing: "border-box",
                    caretColor: "#fff",
                    "&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus, &:-webkit-autofill:active": {
                      WebkitBoxShadow: "0 0 0 1000px #070E1A inset !important",
                      WebkitTextFillColor: "#ffffff !important",
                      caretColor: "#ffffff !important",
                      transition: "background-color 5000s ease-in-out 0s",
                    }
                  }}
                />
                {/* eye: show / hide the password */}
                <Box
                  component="span"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((v) => !v)}
                  title={showPassword ? "Hide password" : "Show password"}
                  sx={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", display: "flex", cursor: "pointer", color: "#7BA8D5", "&:hover": { color: "#fff" } }}
                >
                  {showPassword ? <VisibilityOffIcon sx={{ fontSize: 20 }} /> : <VisibilityIcon sx={{ fontSize: 20 }} />}
                </Box>
                </Box>
              </Box>

              <Box sx={{ display: "flex", gap: 2, pl: { xs: 0, sm: "90px" }, width: "100%", boxSizing: "border-box" }}>
                <Button 
                  onClick={handleExit}
                  sx={{ 
                    bgcolor: "red", 
                    color: "white", 
                    flex: 1, 
                    height: "36px",
                    fontWeight: "bold",
                    textTransform: "none",
                    borderRadius: 0,
                    "&:hover": { bgcolor: "darkred" } 
                  }}
                >
                  Exit
                </Button>
                <Button 
                  type="submit"
                  disabled={loading}
                  sx={{ 
                    bgcolor: "#00B050", 
                    color: "white", 
                    flex: 1,
                    height: "36px",
                    fontWeight: "bold",
                    textTransform: "none",
                    borderRadius: 0,
                    "&:hover": { bgcolor: "#008a3d" } 
                  }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : "Login"}
                </Button>
              </Box>

              {error && (
                <Typography color="error" sx={{ mt: 2, pl: { xs: 0, sm: "90px" } }}>
                  {error}
                </Typography>
              )}
              {isLoggedIn && (
                <Typography color="#00B050" sx={{ mt: 2, pl: { xs: 0, sm: "90px" } }}>
                  Logged in successfully ✅
                </Typography>
              )}
            </Box>
          </Grid>

          {/* Right Side (Tally / Info Panel) */}
          <Grid item xs={12} md={7} sx={{ borderLeft: { md: "1px solid #1B3151" }, borderTop: { xs: "1px solid #1B3151", md: "none" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, height: "100%" }}>
              {tallyData && !continuePreviousShift ? (
                <>
                  <Typography sx={{ color: "#CF8630", textAlign: { xs: "center", sm: "right" }, mb: 3, fontWeight: "bold", fontSize: { xs: "13px", sm: "14px" } }}>
                    Shift Closing User Name : {tallyData.previous_user} 
                    <span 
                      onClick={() => setIsHistoryModalOpen(true)} 
                      style={{ marginLeft: '8px', color: '#4B90FC', cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      History
                    </span>
                  </Typography>

                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: { xs: "center", sm: "flex-end" } }}>
                    <TallyRow 
                      label="CASH" 
                      expected={tallyData.expected_cash} 
                      actual={actualCash} 
                      setActual={setActualCash} 
                      expectedColor="#fff" 
                      readonly={showAdminMode}
                    />
                    <TallyRow 
                      label="UPI" 
                      expected={tallyData.expected_upi} 
                      actual={actualUpi} 
                      setActual={setActualUpi} 
                      expectedColor="#fff" 
                      readonly={showAdminMode}
                    />
                    <TallyRow 
                      label="CARD" 
                      expected={tallyData.expected_card} 
                      actual={actualCard} 
                      setActual={setActualCard} 
                      expectedColor="#fff" 
                      readonly={showAdminMode}
                    />
                    <TallyRow 
                      label="BANK" 
                      expected={tallyData.expected_bank || 0} 
                      actual={tallyData.expected_bank || 0}
                      readonly
                      expectedColor="#689C40"
                      actualColor="#689C40"
                    />
                    <TallyRow 
                      label="CHEQUE" 
                      expected={tallyData.expected_cheque || 0} 
                      actual={tallyData.expected_cheque || 0}
                      readonly
                      expectedColor="#689C40"
                      actualColor="#689C40"
                    />
                    <TallyRow 
                      label="CREDIT" 
                      expected={tallyData.expected_credit || 0} 
                      actual={tallyData.expected_credit || 0}
                      readonly
                      expectedColor="#689C40"
                      actualColor="#689C40"
                    />
                    <TallyRow 
                      label="BALANCE" 
                      expected={tallyData.expected_balance || 0} 
                      actual={actualBalance} 
                      setActual={setActualBalance} 
                      expectedColor="red" 
                      readonly={showAdminMode}
                    />
                    <TallyRow 
                      label="REFUND" 
                      expected={tallyData.expected_refund || 0} 
                      actual={tallyData.expected_refund || 0}
                      readonly
                      expectedColor="#689C40"
                      actualColor="#689C40"
                    />
                  </Box>
                </>
              ) : (
                <Box sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", p: 4, minHeight: 350 }}>
                  <Typography sx={{ color: "#7BA8D5", fontWeight: "bold", fontSize: "16px", mb: 1 }}>
                    {hotelData?.name || "HOTEL MANAGEMENT"}
                  </Typography>
                  <Typography sx={{ color: "#8AAADE", fontSize: "13px", textAlign: "center" }}>
                    {showAdminMode ? "Admin Direct Login Mode" : "No Pending Shift Tally Required"}
                  </Typography>
                </Box>
              )}
            </Box>
          </Grid>
        </Grid>
      </Box>

      {/* History Modal */}
      <Modal
        open={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 1, sm: 2 } }}
      >
        <Box sx={{
          width: '100%', maxWidth: 1100, maxHeight: '90vh', display: 'flex', flexDirection: 'column',
          bgcolor: '#0e1729', border: '1px solid #1B3151', borderRadius: '0px', outline: 'none', overflow: 'hidden'
        }}>
          <Box sx={{ bgcolor: '#203759', py: 1.5, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
            <Typography sx={{ color: '#8AAADE', fontWeight: 'bold' }}>
              SHIFT HISTORY{tallyData?.previous_user ? ` : ${tallyData.previous_user}` : ''}
            </Typography>
            <CloseIcon onClick={() => setIsHistoryModalOpen(false)} sx={{ color: '#8AAADE', cursor: 'pointer', '&:hover': { color: '#fff' } }} />
          </Box>
          {/* Only the table scrolls; the header bar stays on top */}
          <TableContainer component={Paper} sx={{
            flex: 1, minHeight: 0, overflow: 'auto', bgcolor: 'transparent', boxShadow: 'none', borderRadius: 0,
            '&::-webkit-scrollbar': { height: '8px', width: '8px' },
            '&::-webkit-scrollbar-track': { bgcolor: '#070E1A' },
            '&::-webkit-scrollbar-thumb': { bgcolor: '#1B3151', borderRadius: '4px' },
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
                      <TableRow key={tx.unique_key || tx.id || idx} sx={{ '&:hover': { bgcolor: 'rgba(27, 49, 81, 0.3)' } }}>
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
                  <TableRow><TableCell colSpan={9} align="center" sx={{ color: '#7BA8D5', py: 4, borderBottom: 'none' }}>No records with amounts</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Modal>
    </Box>
  );
}

const TallyRow = ({ label, expected, actual, setActual, expectedColor = "white", actualColor = "white", readonly = false }) => (
  <Box sx={{ display: "flex", alignItems: "center", mb: 2, width: "100%", justifyContent: { xs: "center", sm: "flex-end" } }}>
    <Typography sx={{ width: { xs: 65, sm: 80 }, color: "#7BA8D5", fontWeight: "bold", textAlign: "right", mr: { xs: 1, sm: 2 }, fontSize: { xs: "12px", sm: "14px" }, flexShrink: 0 }}>
      {label}
    </Typography>
    <Box sx={{ 
      width: { xs: 95, sm: 120 }, 
      bgcolor: "#070E1A", 
      border: "1px solid #1B3151", 
      px: 1, py: 0.5, mr: { xs: 1, sm: 2 }, color: expectedColor,
      display: "flex", alignItems: "center", minHeight: "35px", height: "35px",
      fontSize: { xs: "13px", sm: "14px" }, boxSizing: "border-box", flexShrink: 0
    }}>
      {expected !== undefined && expected !== null ? Number(expected).toLocaleString() : ""}
    </Box>
    <Box 
      component="input"
      readOnly={readonly}
      value={readonly ? (actual !== undefined && actual !== null ? Number(actual).toLocaleString() : "") : actual}
      onChange={(e) => setActual && setActual(e.target.value)}
      sx={{ 
        width: { xs: 95, sm: 120 }, bgcolor: "#070E1A", border: "1px solid #1B3151", color: actualColor, px: 1, py: 0.5,
        outline: "none", minHeight: "35px", height: "35px", fontFamily: "inherit", fontSize: { xs: "13px", sm: "14px" },
        caretColor: actualColor, boxSizing: "border-box", flexShrink: 0,
        "&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus, &:-webkit-autofill:active": {
          WebkitBoxShadow: "0 0 0 1000px #070E1A inset !important",
          WebkitTextFillColor: `${actualColor} !important`,
          caretColor: `${actualColor} !important`,
          transition: "background-color 5000s ease-in-out 0s",
        }
      }}
    />
  </Box>
);
