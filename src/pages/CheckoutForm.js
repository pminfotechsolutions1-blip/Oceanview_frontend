import React, { useState, useEffect, useRef } from "react";
import {
  Box, Typography, Grid, TextField, Button, Select, MenuItem,
  Table, TableBody, TableCell, TableHead, TableRow, Checkbox, FormControlLabel,
  Paper, CircularProgress, Modal, Backdrop, Fade, IconButton
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import BeveragesModal from "./stock/BeveragesModal";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import dayjs from "dayjs";
import API from "../API/API";
import { toast } from "react-toastify";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { TimeField } from '@mui/x-date-pickers/TimeField';
import MobileCheckoutForm from "./mobile/MobileCheckoutForm";
import { phonePopBtn } from "./mobile/mobileButton";
import { refundChoiceError, refundModeFor, refundModes } from "../utils/refundAccounts";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, glassBtn, headBar, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from "../components/common/formTheme";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

const CustomDateInput = React.forwardRef(({ value, onClick }, ref) => (
  <Box
    onClick={onClick}
    ref={ref}
    sx={{
      background: FIELD_BG, color: '#4B90FC', px: 1.5, py: 0.5, borderRadius: '0px',
      border: FIELD_BORDER, fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
      width: '90px', height: '32px', display: 'flex', alignItems: 'center', boxSizing: 'border-box'
    }}
  >
    {value}
  </Box>
));

const darkField = {
  background: FIELD_BG,
  boxShadow: FIELD_SHADOW,
  borderRadius: '0px',
  border: FIELD_BORDER,
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '& .MuiOutlinedInput-root': { color: '#ffffff !important', height: '30px', fontSize: '12px', borderRadius: '0px' },
  '& .MuiInputBase-input': { padding: '2px 8px', color: '#ffffff !important', WebkitTextFillColor: '#ffffff !important', fontSize: '12px', fontWeight: 400 },
  '& .MuiInputBase-input.Mui-disabled': { color: '#ffffff !important', WebkitTextFillColor: '#ffffff !important', fontSize: '12px' },
  '& .MuiSelect-select': { padding: '2px 8px !important', fontSize: '12px !important', fontWeight: 400, display: 'flex', alignItems: 'center', color: '#ffffff !important' },
  '& .MuiSvgIcon-root': { color: FIELD_ICON },
};

const labelStyle = {
  color: LABEL_COLOR, fontSize: '11px', fontWeight: '500',
  mb: 0.2, display: 'block', textAlign: 'right', pr: 1
};

const formatUserName = (name) => {
  if (!name) return "--";
  const lower = String(name).toLowerCase().trim();
  if (lower === "ramesh admin") {
    return "ramesh Admin";
  }
  return String(name);
};

export default function CheckoutForm({ id: propId, onClose }) {
  const navigate = useNavigate();
  const { id: paramId } = useParams();
  const location = useLocation();
  const id = propId || paramId || location.state?.id;
  const requestIdFromState = location.state?.request_id;
  const requestedAtFromState = location.state?.requested_at;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const checkIsMobile = () => {
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobileWidth = window.innerWidth <= 900;
    return isMobileUA || isMobileWidth;
  };

  const [isMobile, setIsMobile] = useState(checkIsMobile());
  // popup buttons: on the phone the mobile pages' glass button, on the web their own style
  const popBtn = (color, webSx) => (isMobile ? phonePopBtn(color) : webSx);
  // phone only: history tables scroll sideways inside the modal and use tighter cells (desktop unchanged)
  const mobileTableWrap = { overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxHeight: '55vh' };
  const mobileTableSx = { '& th, & td': { px: '6px', py: '6px', whiteSpace: 'nowrap', fontSize: '11px' } };

  useEffect(() => {
    const handleResize = () => setIsMobile(checkIsMobile());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [visitingHistoryOpen, setVisitingHistoryOpen] = useState(false);
  const [visitingHistoryData, setVisitingHistoryData] = useState([]);
  const [visitingLoading, setVisitingLoading] = useState(false);

  const handleOpenVisitingHistory = async () => {
    setVisitingHistoryOpen(true);
    setVisitingLoading(true);
    try {
      const phone = formData.booking_phone_no || formData.guest_phone_no;
      let res = null;
      if (phone) {
        res = await api.get(`api/check-ins?search=${phone}`);
      }
      const list = res?.data?.data || res?.data || [];
      setVisitingHistoryData(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error("Visiting history error", e);
    } finally {
      setVisitingLoading(false);
    }
  };

  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [newTariff, setNewTariff] = useState("");

  const handleSaveTariff = async () => {
    if (!newTariff || isNaN(newTariff) || parseFloat(newTariff) < 0) {
      toast.error("Please enter a valid rate");
      return;
    }
    try {
      const targetId = id || formData.check_in_id || formData.id;
      const rateVal = parseFloat(newTariff);
      setFormData(p => ({ ...p, room_charges: rateVal }));
      await calculateFinancials(formData.include_tax, rateVal, formData.no_of_nights);

      await api.put(`api/check-ins/${targetId}`, {
        room_charges: rateVal,
        no_of_nights: formData.no_of_nights,
        include_tax: formData.include_tax
      });
      toast.success("Tariff updated successfully!");
      setTariffModalOpen(false);
      fetchCheckinData(id);
    } catch (e) {
      toast.error("Failed to update tariff");
    }
  };

  const [timeModalOpen, setTimeModalOpen] = useState(false);
  const [timeModalValue, setTimeModalValue] = useState(dayjs().format("HH:mm:ss"));
  const [timeUpdating, setTimeUpdating] = useState(false);
  const [fetchedCheckinTime, setFetchedCheckinTime] = useState("");

  const formatTime12h = (tStr) => {
    if (!tStr) return "";
    let d = dayjs(`2024-01-01 ${tStr}`, ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD hh:mmA", "YYYY-MM-DD HH:mm"]);
    if (!d.isValid()) d = dayjs(`2024-01-01T${tStr}`);
    return d.isValid() ? d.format("hh:mm A") : tStr;
  };

  const fetchCheckinTime = async (checkinId) => {
    if (!checkinId) return;
    try {
      const res = await api.get(`api/checkin-time?checkin_id=${checkinId}`, null, true);
      const t = res?.data?.time || res?.data?.data?.time;
      if (t) {
        setFetchedCheckinTime(t);
      }
    } catch (e) {
      console.error("Fetch checkin time error:", e);
    }
  };

  const parseTimeString = (timeStr) => {
    if (!timeStr) {
      const now = dayjs();
      return { hour: now.format("hh"), minute: now.format("mm"), ampm: now.format("A") };
    }
    let d = dayjs(`2024-01-01 ${timeStr}`, ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD hh:mmA", "YYYY-MM-DD HH:mm"]);
    if (!d.isValid()) d = dayjs(`2024-01-01T${timeStr}`);
    if (!d.isValid()) d = dayjs();
    return { hour: d.format("hh"), minute: d.format("mm"), ampm: d.format("A") };
  };

  const formatTo24h = (h, m, ampm) => {
    const hNum = parseInt(h, 10);
    let h24 = hNum;
    if (ampm === "PM") {
      h24 = hNum === 12 ? 12 : hNum + 12;
    } else {
      h24 = hNum === 12 ? 0 : hNum;
    }
    return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  };

  const handleOpenTimeModal = () => {
    setTimeModalValue(formData.check_out_time || dayjs().format("HH:mm:ss"));
    setTimeModalOpen(true);
  };

  const handleSaveCheckinTime = async () => {
    const recordCheckinId = formData.check_in_id || formData.checkin_id || formData.id || id;
    if (!recordCheckinId) {
      toast.error("Check-in ID missing!");
      return;
    }

    let formattedTime = timeModalValue;
    const parsed = parseTimeString(timeModalValue);
    formattedTime = formatTo24h(parsed.hour, parsed.minute, parsed.ampm);

    setTimeUpdating(true);
    try {
      await api.post("api/checkin-time", {
        checkin_id: String(recordCheckinId),
        check_in_id: String(recordCheckinId),
        time: formattedTime
      });

      setFormData(p => ({ ...p, check_out_time: formattedTime }));

      try {
        const targetId = id || recordCheckinId;
        await api.put(`api/check-ins/${targetId}`, {
          check_out_date: formData.check_out_date,
          check_out_time: formattedTime,
          no_of_nights: formData.no_of_nights
        });
      } catch (err) {
        console.log("Optional PUT sync notice:", err);
      }

      toast.success("Time updated successfully!");
      setTimeModalOpen(false);
      fetchCheckinData(id);
      fetchCheckinTime(recordCheckinId);
    } catch (e) {
      console.error("Time update error:", e);
      toast.error(e.response?.data?.message || "Failed to update time");
    } finally {
      setTimeUpdating(false);
    }
  };

  const calcTimeoutRef = useRef(null);
  const handleAutoCalc = (tax, charges, nights) => {
    if (calcTimeoutRef.current) clearTimeout(calcTimeoutRef.current);
    calcTimeoutRef.current = setTimeout(() => {
      calculateFinancials(tax, charges, nights);
    }, 500);
  };

  const isTodayClickedRef = useRef(false);

  const [formData, setFormData] = useState({
    check_in_date: "",
    check_in_time: "12:00 PM",
    check_out_date: "",
    check_out_time: dayjs().format("HH:mm:ss"),
    room_number: "",
    booking_guest_name: "",
    booking_phone_no: "",
    check_in_guest_name: "",
    guest_phone_no: "",
    company_name: "",
    booking_type: "",
    room_type: "",
    booking_id: "",
    cust_gst_company: "",
    customer_gst_no: "",
    credit_company: "",
    remarks: "",
    reference: "",

    // Billing (Dynamic from API)
    room_charges: 0,
    total_gross: 0,
    total_tax: 0,
    advance_amt: 0,
    balance_amt: 0,
    pay_mode: "",

    // Additional Services
    total_service_charges: 0,
    total_service_paid: 0,
    total_service_balance: 0,
    services_list: [],

    // Logic fields
    no_of_nights: 1,
    include_tax: false,
    photo1: null, photo2: null, photo3: null, photo4: null
  });

  const [historyOpen, setHistoryOpen] = useState(false);
  const [advHistory, setAdvHistory] = useState([]);
  const [advLoading, setAdvLoading] = useState(false);
  const [advAddData, setAdvAddData] = useState({ amount: "", mode: "CASH" });

  // Credit Company: dropdown from the Credit Company master + New Add popup (same as Check-In Update)
  const [creditCompanies, setCreditCompanies] = useState([]);
  const [isCreditMasterOpen, setIsCreditMasterOpen] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [editingCompany, setEditingCompany] = useState(null);
  const fetchCreditCompanies = async () => {
    try {
      const res = await api.get("api/credit-companies");
      setCreditCompanies(res?.data?.data || res?.data || []);
    } catch (e) { }
  };
  useEffect(() => { fetchCreditCompanies(); }, []);
  const handleAddCreditCompany = async () => {
    const name = newCompanyName.trim().toUpperCase();
    if (!name) { toast.error("Please enter a company name"); return; }
    try {
      await api.post("api/credit-companies", { company_name: name });
      toast.success("Credit Company added successfully!");
      setNewCompanyName("");
      await fetchCreditCompanies();
      setFormData(prev => ({ ...prev, credit_company: name })); // select the new one
      setIsCreditMasterOpen(false);
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to add credit company");
    }
  };
  const handleUpdateCreditCompany = async () => {
    if (!editingCompany) return;
    const name = newCompanyName.trim().toUpperCase();
    if (!name) { toast.error("Please enter a company name"); return; }
    try {
      const oldName = editingCompany.company_name;
      await api.put(`api/credit-companies/${editingCompany.id}`, { company_name: name }, true);
      toast.success("Credit Company updated successfully!");
      setNewCompanyName("");
      setEditingCompany(null);
      await fetchCreditCompanies();
      setFormData(prev => ((prev.credit_company || '').toUpperCase() === (oldName || '').toUpperCase() ? { ...prev, credit_company: name } : prev));
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to update credit company");
    }
  };
  const handleDeleteCreditCompany = async (cid, cname = "") => {
    if (!await appConfirm(`Delete credit company "${cname}"?\n\nIt will not be shown for new entries. Old records saved with it are not changed.`)) return;
    try {
      await api.delete(`api/credit-companies/${cid}`, null, true);
      toast.success("Deleted successfully!");
      if (editingCompany?.id === cid) { setEditingCompany(null); setNewCompanyName(""); }
      await fetchCreditCompanies();
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to delete credit company");
    }
  };

  const [serviceHistoryOpen, setServiceHistoryOpen] = useState(false);
  const [serviceHistoryData, setServiceHistoryData] = useState([]);
  const [serviceHistoryLoading, setServiceHistoryLoading] = useState(false);

  // Beverages entered for this stay (dashboard room -> Beverages); the box shows the PENDING (unpaid) total
  const [bevSales, setBevSales] = useState([]);
  const [bevHistoryOpen, setBevHistoryOpen] = useState(false);
  const [bevLoading, setBevLoading] = useState(false);
  const [bevBlockOpen, setBevBlockOpen] = useState(false);
  // a PENDING sale opened with the history edit icon (BeveragesModal in edit mode)
  const [bevEditSale, setBevEditSale] = useState(null);
  const fetchBevSales = async () => {
    if (!id) return;
    setBevLoading(true);
    try {
      const res = await api.get("api/stock-sales", { check_in_id: id });
      setBevSales(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error("Failed to fetch beverages", e);
    } finally {
      setBevLoading(false);
    }
  };
  useEffect(() => { fetchBevSales(); }, [id]);

  // Room items (ALL OUT, IRON BOX ...) given to this stay and not returned yet: asked once at check-out
  const [roomItemsPending, setRoomItemsPending] = useState([]);
  const [itemsBlockOpen, setItemsBlockOpen] = useState(false);
  const [itemsBusy, setItemsBusy] = useState(false);
  const itemsAckRef = useRef(false);
  const fetchRoomItems = async () => {
    if (!id) return;
    try {
      const res = await api.get("api/room-item-issues", { check_in_id: id, status: "pending" });
      // items admin already kept PENDING do not stop the check-out
      setRoomItemsPending((Array.isArray(res?.data?.data) ? res.data.data : []).filter((r) => !r.pending_at));
    } catch (e) {
      console.error("Failed to fetch room items", e);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchRoomItems(); }, [id]);
  const returnRoomItem = async (row) => {
    setItemsBusy(true);
    try {
      await api.put(`api/room-item-issues/${row.id}/return`, {});
      toast.success(`${row.item_name} returned`);
      fetchRoomItems();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    } finally {
      setItemsBusy(false);
    }
  };
  const returnAllRoomItems = async () => {
    setItemsBusy(true);
    try {
      await api.put(`api/room-item-issues/return-all/${id}`, { skip_admin_pending: true });
      setRoomItemsPending([]);
      toast.success("All items returned");
      return true;
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
      return false;
    } finally {
      setItemsBusy(false);
    }
  };
  // admin: keep the items PENDING (saved with name, time and shift user); no check-out from here
  const markRoomItemsPending = async () => {
    setItemsBusy(true);
    try {
      await api.put(`api/room-item-issues/pending-all/${id}`, {});
      setRoomItemsPending([]);
      setItemsBlockOpen(false);
      toast.success("Items kept PENDING. Now Check Out can be done.");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    } finally {
      setItemsBusy(false);
    }
  };
  const bevPendingTotal = bevSales
    .filter((s) => String(s.pay_mode || "").toUpperCase() === "PENDING")
    .reduce((acc, s) => acc + parseFloat(s.amount || 0), 0);

  const fetchAdvHistory = async () => {
    setAdvLoading(true);
    try {
      const roomNum = formData.room_number;
      const cDate = formData.check_in_date || dayjs().format("YYYY-MM-DD");

      let list = [];

      if (roomNum) {
        try {
          const detailRes = await api.get(`api/advances/get-advance-details?room_number=${roomNum}&date=${cDate}`, null, true);
          const detailData = detailRes?.data?.data || detailRes?.data || {};
          list = detailData.history || detailData.advance_history || detailData.advances || (Array.isArray(detailData) ? detailData : []);
        } catch (err) {
          console.error("Error fetching advance details:", err);
        }
      }

      setAdvHistory(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error("Failed to fetch advance history", e);
    } finally {
      setAdvLoading(false);
    }
  };

  const handleOpenServiceHistory = async () => {
    setServiceHistoryOpen(true);
    setServiceHistoryLoading(true);
    try {
      const roomNum = formData.room_number;
      const targetId = id || formData.check_in_id || formData.id;
      const resId = formData.reservation_id;

      let url = `api/guest-additional-services`;
      if (roomNum) {
        url += `?room_number=${roomNum}`;
      } else if (targetId) {
        url += `?check_in_id=${targetId}`;
      }
      const res = await api.get(url);
      let list = res?.data?.data || res?.data || [];
      if (!Array.isArray(list)) list = [];

      const filtered = list.filter(item =>
        (roomNum && String(item.room_number) === String(roomNum)) ||
        (targetId && String(item.check_in_id) === String(targetId)) ||
        (resId && String(item.reservation_id) === String(resId))
      );
      setServiceHistoryData(filtered);
    } catch (e) {
      console.error("Failed to fetch service history", e);
    } finally {
      setServiceHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (historyOpen) {
      fetchAdvHistory();
    }
  }, [historyOpen]);

  const handleAddAdvanceInCheckout = async () => {
    if (!advAddData.amount || parseFloat(advAddData.amount) <= 0) {
      toast.error("Enter a valid advance amount");
      return;
    }
    if (!advAddData.mode) {
      toast.error("Please select a Payment Mode");
      return;
    }
    setAdvLoading(true);
    try {
      const resId = formData.reservation_id || formData.id || id;
      await api.post("api/advances", {
        reservation_id: resId,
        booking_id: formData.booking_id || "",
        check_in_id: id,
        advance_amount: advAddData.amount,
        pay_mode: advAddData.mode,
        advance_type: "CHECKOUT ADVANCE"
      });
      toast.success("Advance added successfully");
      setAdvAddData({ amount: "", mode: "CASH" });
      fetchAdvHistory();
    } catch (e) {
      toast.error("Error saving advance");
    } finally {
      setAdvLoading(false);
    }
  };

  const [acModalOpen, setAcModalOpen] = useState(false);
  const [collectItemsModalOpen, setCollectItemsModalOpen] = useState(false);
  const [collectAllOutModalOpen, setCollectAllOutModalOpen] = useState(false);
  // CP guest: breakfast of the checkout morning NOT marked or marked NO (Complimentary Breakfast report) -> popup
  const [breakfastAlert, setBreakfastAlert] = useState(null);
  const [breakfastNoCount, setBreakfastNoCount] = useState(null); // NO chosen in the popup: how many did not eat
  const [breakfastSaving, setBreakfastSaving] = useState(false);

  // mark today's breakfast from the checkout popup (same record as the Complimentary Breakfast report), then check out
  const markBreakfastAndCheckout = async (notAte) => {
    const s = breakfastAlert;
    const people = parseInt(s?.persons || 0, 10) || 0;
    const n = parseInt(notAte, 10);
    if (isNaN(n) || n < 0 || n > people) {
      toast.error(`Enter a number from 0 to ${people}`);
      return;
    }
    setBreakfastSaving(true);
    try {
      await api.post("api/reports/complimentary-breakfast/mark", {
        date: dayjs().format("YYYY-MM-DD"),
        check_in_id: id || formData.id || formData.check_in_id,
        ate: people - n,
        not_ate: n,
      }, true);
      toast.success(`Breakfast saved: ${people - n} ate, ${n} did not eat`);
      setBreakfastAlert(null);
      setBreakfastNoCount(null);
      handleCheckoutActual();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to save breakfast");
    } finally {
      setBreakfastSaving(false);
    }
  };

  // ALL OUT given to this room (Additional Services) -> ask to collect it; otherwise no popup
  const checkAllOutThenCheckout = async () => {
    try {
      const res = await api.get("api/guest-additional-services/all-out-rooms", null, true);
      const rooms = Array.isArray(res?.data) ? res.data : [];
      const stayId = String(id || formData.id || formData.check_in_id);
      if (rooms.some((r) => String(r.check_in_id) === stayId)) {
        setCollectAllOutModalOpen(true);
        return;
      }
    } catch (e) {
      // the ALL OUT check must never block a checkout
    }
    checkBreakfastThenCheckout();
  };

  const checkBreakfastThenCheckout = async () => {
    try {
      const res = await api.get(
        `api/reports/complimentary-breakfast/status?check_in_id=${id || formData.id || formData.check_in_id}&date=${dayjs().format("YYYY-MM-DD")}`,
        null, true
      );
      const s = res?.data;
      // YES marked (nobody missed it), not a CP stay, before 7:30 AM (breakfast is NO automatically), or the
      // guest arrived today after breakfast time (no breakfast this morning): check out straight away
      if (s && s.is_cp && !s.before_breakfast_time && s.breakfast_due !== false && (!s.marked || (s.not_ate || 0) > 0)) {
        setBreakfastNoCount(null);
        setBreakfastAlert(s);
        return;
      }
    } catch (e) {
      // the breakfast check must never block a checkout
    }
    handleCheckoutActual();
  };
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundAccounts, setRefundAccounts] = useState([]); // Masters > Expenses accounts
  const [refundSaving, setRefundSaving] = useState(false);
  const [refundData, setRefundData] = useState({
    refund_amount: 0,
    expense_account_id: "",
    pay_mode: "",
    phone_pay_number: "",
    phone_pay_name: "",
    remarks: ""
  });

  // Settlement Modal State
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [settlementLedger, setSettlementLedger] = useState(null);
  const [settlementLoading, setSettlementLoading] = useState(false);
  const [settling, setSettling] = useState(false);

  const openSettlementModal = async () => {
    setSettlementModalOpen(true);
    setSettlementLoading(true);
    try {
      const targetId = String(id || formData.check_in_id || formData.id);
      const roomNo = String(formData.room_number);

      // Attempt 1: Search by ID
      let res = await api.get(`api/room-wise-ledgers?search=${targetId}`);
      let rows = res?.data?.data || res?.data || [];
      let ledger = rows.find(l => String(l.check_in_id) === targetId);

      // Attempt 2: Search by Room No if not found
      if (!ledger && roomNo) {
        res = await api.get(`api/room-wise-ledgers?search=${roomNo}`);
        rows = res?.data?.data || res?.data || [];
        ledger = rows.find(l => String(l.check_in_id) === targetId || String(l.room_number) === roomNo);
      }

      // Attempt 3: Search in today's comprehensive list
      if (!ledger) {
        const today = dayjs().format("YYYY-MM-DD");
        res = await api.get(`api/room-wise-ledgers?date=${today}`);
        rows = res?.data?.data || res?.data || [];
        ledger = rows.find(l => String(l.check_in_id) === targetId || (roomNo && String(l.room_number) === roomNo));
      }

      setSettlementLedger(ledger);
    } catch (e) {
      console.error("Settlement fetch error:", e);
    } finally {
      setSettlementLoading(false);
    }
  };

  const handleSettleNow = async () => {
    if (!await appConfirm(`Are you sure you want to settle Room ${formData.room_number}?`)) return;
    setSettling(true);
    try {
      // 1. Settle in Ledger IF found
      if (settlementLedger) {
        try {
          await api.post(`api/room-wise-ledgers/${settlementLedger.id}/settle`);
        } catch (le) {
          console.error("Ledger settlement API error:", le);
        }
      }

      // 2. Sync Check-In (Source of truth for Additional Services on this page)
      const targetId = id || formData.check_in_id || formData.id;
      await api.put(`api/check-ins/${targetId}`, {
        total_service_paid: formData.total_service_charges
      });

      toast.success("Settlement successful!");
      setSettlementModalOpen(false);
      fetchCheckinData(id); // Final sync
    } catch (e) {
      toast.error(e.response?.data?.message || "Settlement failed");
    } finally {
      setSettling(false);
    }
  };

  const [paymentModes, setPaymentModes] = useState([]);

  useEffect(() => {
    fetchPaymentModes();
    if (id) fetchCheckinData(id);
    fetchNextInvoice();
  }, [id]);

  // Print Bill on the stay: only then it gets an invoice no (shown as Next Invoice No)
  const isPrintBill = [true, 1, "1", "true"].includes(formData.print_bill);

  const fetchNextInvoice = async () => {
    try {
      const invRes = await api.get("api/reports/next-invoice-number");
      if (invRes?.data?.next_invoice_no) {
        setFormData(prev => ({ ...prev, next_invoice_no: invRes.data.next_invoice_no }));
      }
    } catch (err) { }
  };

  const fetchPaymentModes = async (companyName) => {
    try {
      const url = companyName ? `api/payment-modes?company_name=${companyName}` : "api/payment-modes";
      const res = await api.get(url);
      setPaymentModes(res?.data?.data || res?.data || []);
    } catch (e) { console.error(e); }
  };

  const fetchCheckinData = async (targetId) => {
    setLoading(true);
    try {
      const res = await api.get(`api/check-ins/${targetId}`);
      const data = res?.data?.data || res?.data;
      if (data) {
        const activeCheckinId = data.check_in_id || data.checkin_id || data.id || targetId;
        if (activeCheckinId) {
          fetchCheckinTime(activeCheckinId);
        }
        const payModeRaw = (data.pay_mode || "").toUpperCase();
        const companyNorm = (data.company_name || "").toUpperCase().replace(/[\s-]/g, "");
        const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";

        let isActuallyCredit = payModeRaw === 'CREDIT' ||
          data.is_credit === true || Number(data.is_credit) === 1 ||
          parseFloat(data.btc || 0) > 0 ||
          (data.status || "").toUpperCase().includes("CREDIT");

        let ledgerCreditDetected = parseFloat(data.btc || 0) > 0;

        // Fallback: Check if balance is 0 but charges exist and it's a corporate company
        if (!isActuallyCredit && isCorporate && parseFloat(data.balance_amt) === 0 && parseFloat(data.total_gross || 0) > 0) {
          // Check if there was any significant cash/upi pay. If not, conclude it's credit
          const totalPaid = parseFloat(data.advance_amt || 0) + parseFloat(data.total_service_paid || 0);
          if (totalPaid === 0 || totalPaid < parseFloat(data.total_gross || 0)) {
            // Verify via ledger if possible
            try {
              const lres = await api.get(`api/room-wise-ledgers?search=${targetId}`);
              const ledger = (lres.data?.data || []).find(l => l.check_in_id == targetId);
              if (ledger && parseFloat(ledger.btc) > 0) {
                isActuallyCredit = true;
                ledgerCreditDetected = true;
              }
            } catch (e) { }
          }
        }

        // AUTOMATIC SYNC: If it's PAID but not in Ledger as Credit, move it to credit automatically
        if (isCorporate && !ledgerCreditDetected && (data.payment_status || "").toUpperCase() === "PAID" && !window._manualCancelledIds?.includes(targetId)) {
          try {
            await api.post(`api/room-wise-ledgers/toggle-credit-by-checkin/${targetId}`);
            isActuallyCredit = true;
            ledgerCreditDetected = true;
          } catch (e) { console.error("Auto-toggle failed", e); }
        }

        setIsCredited(isActuallyCredit);

        setFormData(prev => {
          const isPrevToday = isTodayClickedRef.current || (prev.check_out_date && prev.check_out_date === dayjs().format("YYYY-MM-DD"));
          const targetCheckoutDate = isPrevToday
            ? dayjs().format("YYYY-MM-DD")
            : (requestedAtFromState ? dayjs(requestedAtFromState).format("YYYY-MM-DD") : (data.check_out_date || dayjs().format("YYYY-MM-DD")));

          const updated = {
            ...prev,
            ...data,
            original_check_out_date: data.check_out_date || prev.original_check_out_date || dayjs().format("YYYY-MM-DD"),
            check_out_date: targetCheckoutDate,
            check_out_time: requestedAtFromState ? dayjs(requestedAtFromState).format("HH:mm:ss") : dayjs().format("HH:mm:ss"),
            scheduled_check_out_time: data.check_out_time || prev.scheduled_check_out_time || "11:00:00",
            room_charges: data.room_charges || (data.total_gross && data.no_of_nights ? (parseFloat(data.total_gross) / Math.max(1, parseInt(data.no_of_nights))).toFixed(2) : 0),
            total_gross: data.total_gross || 0,
            total_tax: data.total_tax || 0,
            advance_amt: data.advance_amt || 0,
            balance_amt: (Math.abs(parseFloat(data.balance_amt || 0)) < 0.005 ? 0 : parseFloat(data.balance_amt || 0)).toFixed(2).replace(/^-0\.00$/, '0.00'),
            pay_mode: isActuallyCredit ? 'CREDIT' : '',
            total_service_charges: parseFloat(data.total_service_charges || 0).toFixed(2),
            total_service_paid: parseFloat(data.total_service_paid || 0).toFixed(2),
            total_service_balance: parseFloat(data.total_service_balance || 0).toFixed(2),
            services_list: data.services_list || [],
            no_of_nights: data.no_of_nights || 1
          };
          // Saved stay amounts are the bill (e.g. a 2-night reservation checked in a day late keeps its 3000 gross);
          // only work them out from rate x nights when nothing is saved yet. The Update button still recalculates.
          if (parseFloat(data.total_gross || 0) > 0) {
            updated.total_charges = data.total_charges || (parseFloat(data.total_gross) - parseFloat(data.total_tax || 0)).toFixed(2);
          } else {
            calculateFinancials(updated.include_tax, updated.room_charges, updated.no_of_nights);
          }
          return updated;
        });
        fetchPaymentModes(data.company_name);
      }
    } catch (e) { } finally { setLoading(false); }
  };

  // balance_amt is taken directly from API - no client-side override

  const calculateFinancials = React.useCallback(async (isTaxIncluded, overrideCharges, overrideNights) => {
    const c = overrideCharges !== undefined ? overrideCharges : (parseFloat(formData.room_charges) || 0);
    const n = overrideNights !== undefined ? overrideNights : (parseInt(formData.no_of_nights) || 1);

    try {
      const payload = {
        room_charges_per_night: c,
        no_of_nights: n,
        include_tax: !!isTaxIncluded
      };
      const res = await api.post("api/calculate-checkin-financials", payload);
      const data = res.data;

      setFormData(prev => ({
        ...prev,
        include_tax: !!isTaxIncluded,
        // Keep what the user typed ("163020." / "163020.5") while it is the same number: putting the server's
        // number back removed the decimal point while typing (mostly on phones, where typing is slower).
        // Also keep it when the user typed more after this request was sent.
        room_charges: (() => {
          const back = data.room_charges_per_night;
          if (back === undefined) return prev.room_charges;
          const typed = prev.room_charges;
          const sent = parseFloat(c) || 0;
          if ((parseFloat(typed) || 0) !== sent) return typed;
          if (Math.abs((parseFloat(back) || 0) - sent) < 0.005) return typed;
          return back;
        })(),
        total_charges: data.total_charges,
        total_tax: data.total_tax,
        total_gross: data.total_gross,
        tax_percentage: data.tax_percentage || 0,
      }));
    } catch (e) {
      console.error("Checkout API Calc Error:", e);
    }
  }, [formData.total_service_balance, formData.advance_amt, formData.room_charges, formData.no_of_nights]);

  const saveAdminUpdate = async () => {
    // Removed automatic call to calculateFinancials to allow saving manual adjustments without system overrides

    // Now actually PUT the new financials to the backend
    try {
      const payload = {
        room_charges: formData.room_charges,
        total_charges: formData.total_charges,
        total_tax: formData.total_tax,
        total_gross: formData.total_gross,
        no_of_nights: formData.no_of_nights,
        include_tax: formData.include_tax,
        check_out_date: formData.check_out_date,
        check_in_date: formData.check_in_date
      };

      const targetId = id || formData.check_in_id || formData.id;
      await api.put(`api/check-ins/${targetId}`, payload);
      toast.success("Room Charges Saved Successfully!");
      fetchCheckinData(id); // Reload fresh data to sync UI
    } catch (e) {
      console.error(e);
      toast.error("Failed to update database record");
    }
  };

  const [isCredited, setIsCredited] = useState(false);

  // Credit / Credit Cancel / Settlement / Tariff change: admin & superadmin always,
  // a USER account only when ticked for it in Masters > Admin Access > User Permissions
  const [myPerms, setMyPerms] = useState([]);
  useEffect(() => {
    api.get("api/admin-access").then((res) => setMyPerms(res?.data?.my_perms || [])).catch(() => { });
  }, []);
  const canDo = (key) => (localStorage.getItem("role") || "").toLowerCase() !== "user" || myPerms.includes(key);

  const handleCreditToggle = async () => {
    const msg = isCredited ? "Cancel Credit and move to Balance?" : "Move balance to credit?";
    if (!await appConfirm(msg)) return;

    try {
      // Save current balance before toggle so it stays visible on screen
      const savedBalance = formData.balance_amt;

      await api.post(`api/room-wise-ledgers/toggle-credit-by-checkin/${id}`);
      const newCreditedStatus = !isCredited;

      // Prevent auto-revert: If we just cancelled, mark this ID as manually handled
      if (!window._manualCancelledIds) window._manualCancelledIds = [];
      if (!newCreditedStatus) {
        if (!window._manualCancelledIds.includes(id)) window._manualCancelledIds.push(id);
      } else {
        window._manualCancelledIds = window._manualCancelledIds.filter(mid => mid !== id);
      }

      setIsCredited(newCreditedStatus);
      setFormData(p => ({ ...p, pay_mode: newCreditedStatus ? 'CREDIT' : '' }));
      toast.success(newCreditedStatus ? "Moved to Credit Accounts" : "Credit Cancelled");

      // Fetch fresh data then restore balance — backend may zero it but UI should keep showing it
      await fetchCheckinData(id);

      // Restore balance so it remains visible (not zeroed by API) and checkout still works
      setFormData(p => ({
        ...p,
        balance_amt: savedBalance,
        pay_mode: newCreditedStatus ? 'CREDIT' : '',
        ...(newCreditedStatus ? {} : { credit_company: "" }) // Credit Cancel clears the credit company
      }));
    } catch (e) {
      toast.error(e.response?.data?.message || (isCredited ? "Failed to cancel credit" : "Failed to move to credit"));
    }
  };

  // Users may check out only until the booking's scheduled check-out (date + booking end time,
  // e.g. Day Use 11:00 PM). check_out_time holds the actual check-out time (now), so it can't be the deadline.
  const isScheduledCheckoutPassed = () => {
    const dateStr = formData.original_check_out_date || formData.check_out_date || dayjs().format("YYYY-MM-DD");
    let d = dayjs(dateStr, ["YYYY-MM-DD", "DD-MM-YYYY"]);
    if (!d.isValid()) d = dayjs(dateStr);
    const timeStr = (fetchedCheckinTime || formData.scheduled_check_out_time || "11:00:00").replace(/\s+/g, "");
    let t = dayjs(`2024-01-01 ${timeStr}`, ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD hh:mmA", "YYYY-MM-DD HH:mm"]);
    if (!t.isValid()) t = dayjs(`2024-01-01T${timeStr}`);
    if (!d.isValid() || !t.isValid()) return false;
    return dayjs().isAfter(dayjs(`${d.format("YYYY-MM-DD")}T${t.format("HH:mm:ss")}`));
  };

  const handleCheckout = () => {
    isTodayClickedRef.current = true;
    const todayStr = dayjs().format("YYYY-MM-DD");

    setFormData(p => ({ ...p, check_out_date: todayStr }));

    const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");
    const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";

    const currentPayMode = (formData.payment_status === "PAID") ? (isCorporate ? "CREDIT" : "CLEAR") :
      (parseFloat(formData.balance_amt) === 0) ? "CLEAR" :
        (parseFloat(formData.balance_amt) < 0) ? "REFUND" :
          (isCredited) ? "CREDIT" :
            (formData.pay_mode || "");

    const userRole = (localStorage.getItem("role") || "").toLowerCase();
    const isUser = userRole === "user";

    // HOUSE GUEST stays check out only after the booking is moved to Credit (by admin)
    if (companyNorm === "HOUSEGUEST" && !isCredited) {
      window.alert(isUser
        ? "HOUSE GUEST booking: check-out is allowed only after the booking is moved to Credit.\n\nPlease ask the Admin to move this booking to Credit."
        : "HOUSE GUEST booking: check-out is allowed only after the booking is moved to Credit.\n\nOpen Check-In Update, select the Credit Company and click UPDATE, then Check Out.");
      return;
    }

    if (isUser && isScheduledCheckoutPassed()) {
      handleDummyCheckout();
      return;
    }

    // PENDING beverages of this stay must be collected (Beverages -> edit -> CASH/UPI) before check-out
    if (bevPendingTotal > 0) {
      setBevBlockOpen(true);
      return;
    }

    // room items not returned yet: return them, or go on and leave them in the Pending Room Items report
    if (roomItemsPending.length > 0 && !itemsAckRef.current) {
      setItemsBlockOpen(true);
      return;
    }

    if (!currentPayMode) {
      toast.error("Please SELECT MODE (Transaction Mode) before Check Out!");
      return;
    }

    const serviceBalance = parseFloat(formData.total_service_balance) || 0;
    if (serviceBalance > 0) {
      toast.error("Additional Services Balance is pending! Please settle it before Check Out.");
      return;
    }

    const balance = parseFloat(formData.balance_amt) || 0;
    if (balance < 0) {
      setRefundData(prev => ({
        ...prev,
        refund_amount: Math.abs(balance).toFixed(2),
        phone_pay_number: formData.guest_phone_no || "",
        phone_pay_name: formData.check_in_guest_name || ""
      }));
      // the refund is also an entry in Expenses: it needs the account it is paid from
      api.get("api/expense-accounts", null, true)
        .then((res) => setRefundAccounts(Array.isArray(res?.data) ? res.data : []))
        .catch(() => toast.error("Accounts could not be loaded"))
        .finally(() => setRefundModalOpen(true));
    } else {
      setAcModalOpen(true);
    }
  };

  const handleRefundSubmit = async () => {
    if (refundSaving) return; // a second click must not record the refund twice
    const choiceError = refundChoiceError(refundAccounts, refundData.expense_account_id, refundData.pay_mode);
    if (choiceError) {
      toast.error(choiceError);
      return;
    }
    setRefundSaving(true);
    try {
      const payload = {
        check_in_id: id,
        ...refundData,
        expense_account_id: refundData.expense_account_id || null
      };
      await api.post("api/refund-reports", payload);
      toast.success("Refund Recorded Successfully");

      const savedCheckoutDate = (formData.check_out_date && !dayjs(formData.check_out_date).isAfter(dayjs(), 'day'))
        ? formData.check_out_date
        : dayjs().format("YYYY-MM-DD");

      // Refresh data after refund to update balance to 0 on screen
      await fetchCheckinData(id);

      // Restore checkout date to today's date so it does not revert to tomorrow from API fetch
      setFormData(p => ({ ...p, check_out_date: savedCheckoutDate }));

      setRefundModalOpen(false);
      setAcModalOpen(true); // Now proceed to AC check
    } catch (e) {
      if (!e?.response?.data?.message) toast.error("Failed to record refund");
    } finally {
      setRefundSaving(false);
    }
  };

  const handleCheckoutActual = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");
      const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";

      // 1. If it's a credit booking, POST to credit-accounts first
      // Note: toggle-credit API might make this redundant, but leaving it as a fallback commit
      if ((isCorporate || companyNorm === "HOUSEGUEST") && (formData.pay_mode === 'CREDIT' || isCredited)) {
        try {
          const creditPayload = {
            check_in_id: id || formData.id || formData.check_in_id,
            // an invoice no only for a stay with Print Bill on (the real one is given at checkout)
            invoice_no: isPrintBill ? (formData.invoice_no || null) : null
          };
          await api.post("api/credit-accounts", creditPayload);
        } catch (e) {
          // ignore if already credited
        }
      }

      // 2. Final Checkout
      const currentPayMode = (formData.payment_status === "PAID") ? (isCorporate ? "CREDIT" : "CLEAR") :
        (parseFloat(formData.balance_amt) === 0) ? "CLEAR" :
          (parseFloat(formData.balance_amt) < 0) ? "REFUND" :
            (isCredited) ? "CREDIT" :
              (formData.pay_mode || "");

      const finalCheckoutDate = (formData.check_out_date && dayjs(formData.check_out_date).isAfter(dayjs(), 'day'))
        ? dayjs().format("YYYY-MM-DD")
        : (formData.check_out_date || dayjs().format("YYYY-MM-DD"));

      const payload = {
        amount_paid: formData.balance_amt,
        pay_mode: currentPayMode,
        room_charges: formData.room_charges,
        no_of_nights: formData.no_of_nights,
        total_tax: formData.total_tax,
        total_gross: formData.total_gross,
        balance_amt: formData.balance_amt,
        total_service_paid: formData.total_service_paid,
        total_service_balance: formData.total_service_balance,
        check_out_date: finalCheckoutDate,
        check_out_time: formData.check_out_time || dayjs().format("HH:mm:ss")
      };
      await api.post(`api/check-ins/${id}/checkout`, payload);

      if (requestIdFromState) {
        try {
          await api.put(`api/checkout-requests/${requestIdFromState}/complete`);
        } catch (reqErr) {
          console.error("Failed to complete checkout request:", reqErr);
        }
      }

      toast.success("Checked-out successfully (Credit Recorded)!");
      if (onClose) onClose();
      navigate("/room-master");
    } catch (e) {
      console.error(e);
      toast.error("Checkout failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDummyCheckout = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const targetId = id || formData.check_in_id || formData.id;
      await api.post(`api/checkout-requests`, {
        check_in_id: targetId
      });
      toast.success("Checkout request sent to admin successfully!");
      if (onClose) onClose();
      navigate("/room-master");
    } catch (e) {
      console.error(e);
      toast.error(e.response?.data?.message || "Failed to send checkout request");
    } finally {
      setSaving(false);
    }
  };

  const renderMobileCheckoutForm = () => {
    return (
      <MobileCheckoutForm
        formData={formData}
        setFormData={setFormData}
        fetchedCheckinTime={fetchedCheckinTime}
        isScheduledCheckoutPassed={isScheduledCheckoutPassed}
        formatTime12h={formatTime12h}
        handleOpenVisitingHistory={handleOpenVisitingHistory}
        handleOpenTimeModal={handleOpenTimeModal}
        setTariffModalOpen={setTariffModalOpen}
        setNewTariff={setNewTariff}
        handleAutoCalc={handleAutoCalc}
        setHistoryOpen={setHistoryOpen}
        handleOpenServiceHistory={handleOpenServiceHistory}
        bevPendingTotal={bevPendingTotal}
        saving={saving}
        openBevHistory={() => { setBevHistoryOpen(true); fetchBevSales(); }}
        openSettlementModal={openSettlementModal}
        handleCreditToggle={handleCreditToggle}
        handleCheckout={handleCheckout}
        handleDummyCheckout={handleDummyCheckout}
        saveAdminUpdate={saveAdminUpdate}
        isCredited={isCredited}
        paymentModes={paymentModes}
        onClose={onClose}
        navigate={navigate}
      />
    );
  };

  const getRole = () => {
    let r = localStorage.getItem("role") || localStorage.getItem("user_role") || localStorage.getItem("userRole") || "";
    if (!r) {
      try {
        const userObj = JSON.parse(localStorage.getItem("user") || localStorage.getItem("userData") || "{}");
        r = userObj.role || userObj.user_role || userObj.role_name || "";
      } catch (e) { }
    }
    return String(r).toLowerCase().trim();
  };

  const userRole = getRole();
  const isAdminOrSuperAdmin = !userRole || userRole.includes("admin") || userRole.includes("super");
  const showMobileForm = isMobile;

  const renderFieldRow = (label, name, disabled = false) => (
    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
      <Typography sx={{ ...labelStyle, width: '130px' }}>{label}:</Typography>
      <TextField
        fullWidth size="small"
        value={formData[name] || ""}
        disabled={disabled}
        onChange={(e) => setFormData(p => ({ ...p, [name]: e.target.value.toUpperCase() }))}
        sx={{ ...darkField, flex: 1 }}
      />
    </Box>
  );

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 10 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: showMobileForm ? 0 : 2, px: showMobileForm ? 0 : 1, bgcolor: '#0b1120', minHeight: '100vh' }}>
      {showMobileForm ? renderMobileCheckoutForm() : (
        <Box sx={{ width: '660px', maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', alignSelf: 'flex-start' }}>
          {/* Top Header */}
          <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
            <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Check Out Page</Typography>
          </Box>

          <Box sx={{ px: 3, mt: 1 }}>
            <Grid container spacing={4}>
              {/* LEFT COLUMN */}
              <Grid item xs={5}>
                {/* Guest Details Box */}
                <Box sx={{ background: FIELD_BG, boxShadow: FIELD_SHADOW, border: FIELD_BORDER, p: 0.3, px: 2, borderRadius: '0px', mb: 2, width: '238px' }}>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Box sx={{ mb: 1 }}>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Company Name</Typography>
                        <Typography sx={{ fontSize: '13px', color: '#ffffff', textTransform: 'uppercase' }}>{formData.company_name || "N/A"}</Typography>
                        <Typography sx={{ fontSize: '12px', color: '#00e5ff' }}>{formData.booking_id || "N/A"}</Typography>
                      </Box>
                      <Box>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Guest Name</Typography>
                        <Typography sx={{ fontSize: '13px', color: '#ffffff', textTransform: 'uppercase' }}>{formData.booking_guest_name || "N/A"}</Typography>
                        <Typography sx={{ fontSize: '12px', color: '#00e5ff' }}>{formData.check_in_guest_name || "N/A"}</Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box sx={{ mb: 1, display: 'flex', gap: 8 }}>
                        <Box>
                          <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Phone Number</Typography>
                          <Typography sx={{ fontSize: '12px', color: '#ffffff' }}>{formData.booking_phone_no || "N/A"}</Typography>
                          <Typography sx={{ fontSize: '11px', color: '#00e5ff' }}>{formData.guest_phone_no || "N/A"}</Typography>
                        </Box>
                        <Box>
                          <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Booking Type</Typography>
                          <Typography sx={{ fontSize: '12px', color: '#ffffff', textTransform: 'uppercase' }}>{formData.room_type || "N/A"}</Typography>
                          <Typography sx={{ fontSize: '11px', color: '#00e5ff', }}>{formData.booking_type || "N/A"}</Typography>
                        </Box>
                      </Box>
                    </Grid>
                  </Grid>
                </Box>

                {/* Inputs Section */}
                <Box sx={{ mb: 1, width: '270px' }}>
                  <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Guest GST Company Name</Typography>
                  <TextField fullWidth size="small" disabled value={formData.cust_gst_company || ""} onChange={(e) => setFormData(p => ({ ...p, cust_gst_company: e.target.value.toUpperCase() }))} sx={darkField} />
                </Box>

                <Box sx={{ mb: 1, width: '270px' }}>
                  <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Guest GST No</Typography>
                  <TextField fullWidth size="small" disabled value={formData.customer_gst_no || ""} onChange={(e) => setFormData(p => ({ ...p, customer_gst_no: e.target.value.toUpperCase() }))} sx={darkField} />
                </Box>

                <Box sx={{ mb: 1, width: '270px' }}>
                  <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Credit Company</Typography>
                  {/* HOUSE GUEST credit is set only from Check-In Update, so the box is locked here */}
                  {(() => {
                    const creditLocked = (localStorage.getItem("role") || "").toLowerCase() === "user" || (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "") === "HOUSEGUEST";
                    const names = creditCompanies.map(c => c.company_name).filter(Boolean);
                    const cur = (formData.credit_company || '').trim().toUpperCase();
                    // a company deleted from the master still shows on the stays saved with it
                    const opts = cur && !names.some(n => String(n).toUpperCase() === cur) ? [cur, ...names] : names;
                    return (
                      <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
                        <Select fullWidth size="small" displayEmpty disabled={creditLocked}
                          value={cur}
                          onChange={(e) => setFormData(p => ({ ...p, credit_company: e.target.value }))}
                          sx={{ flex: 1, minWidth: 0, ...darkField }}
                          MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#ffffff', maxHeight: 300 } } }}
                        >
                          <MenuItem value=""><em>-- Select --</em></MenuItem>
                          {opts.map((o, i) => <MenuItem key={i} value={String(o).toUpperCase()}>{String(o).toUpperCase()}</MenuItem>)}
                        </Select>
                        <Button size="small" disabled={creditLocked}
                          onClick={() => { setNewCompanyName(''); setEditingCompany(null); setIsCreditMasterOpen(true); }}
                          sx={{ ...glassBtn('#00be0d', '32px'), fontSize: '9px', minWidth: '40px', px: 1, flexShrink: 0 }}>
                          New Add
                        </Button>
                      </Box>
                    );
                  })()}
                </Box>

                <Box sx={{ mb: 1, display: 'flex', flexDirection: 'column', width: '200px' }}>
                  <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Room Number</Typography>
                  <Box sx={{ ...darkField, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '32px', width: '130px' }}>
                    <Typography sx={{ color: '#00e5ff', fontWeight: 'bold', fontSize: '16px' }}>{formData.room_number}</Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1, width: '270px' }}>
                  <Box sx={{ width: '135px' }}>
                    <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Check In Date</Typography>
                    <TextField fullWidth size="small" value={dayjs(formData.check_in_date).format("DD-MM-YYYY")} disabled sx={darkField} />
                  </Box>
                  <Box sx={{ width: '125px' }}>
                    <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Time</Typography>
                    {/* Guest's actual arrival time (e.g. 03:14 PM), not the standard 12:00 slot time */}
                    <TextField fullWidth size="small" value={(() => {
                      const orig = String(formData.original_check_in_time || "");
                      const sameDay = !formData.original_check_in_date || !formData.check_in_date
                        || dayjs(formData.original_check_in_date).format("YYYY-MM-DD") === dayjs(formData.check_in_date).format("YYYY-MM-DD");
                      const t = (/^\d{2}:\d{2}/.test(orig) && sameDay) ? orig : String(formData.check_in_time || "");
                      const m = t.match(/^(\d{2}):(\d{2})/);
                      if (!m) return t;
                      const hh = Number(m[1]);
                      return `${String(hh % 12 === 0 ? 12 : hh % 12).padStart(2, "0")}:${m[2]} ${hh >= 12 ? "PM" : "AM"}`;
                    })()} disabled sx={darkField} />
                  </Box>
                </Box>

                {(() => {
                  const userRole = (localStorage.getItem('role') || '').toLowerCase();
                  const isUserRole = userRole === 'user';
                  const compNorm = (formData.company_name || '').toUpperCase().replace(/[\s-]/g, "");
                  const isWalkinOrTreeboWalkin = compNorm.includes("WALKIN");
                  const isCheckoutDateDisabled = isUserRole && !isWalkinOrTreeboWalkin;

                  return (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1, width: '270px' }}>
                      <Box sx={{ width: '135px' }}>
                        <Typography sx={{ fontSize: '12px', color: '#8faac8', mb: 0.5 }}>Check Out Date</Typography>
                        <TextField
                          fullWidth
                          size="small"
                          value={formData.check_out_date ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""}
                          disabled
                          sx={darkField}
                          autoComplete="off"
                        />
                      </Box>
                      <Box sx={{ width: '115px' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                          <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Time</Typography>
                          {fetchedCheckinTime && (
                            <Typography sx={{ fontSize: '11px', color: '#ffeb3b', fontWeight: 'bold' }}>
                              {formatTime12h(fetchedCheckinTime)}
                            </Typography>
                          )}
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0, alignItems: 'center', justifyContent: 'flex-end', ml: -1.2 }}>
                          {/* Hour Select */}
                          <Select
                            size="small"
                            disabled={isUserRole}
                            value={formData.check_out_time ? dayjs(`2024-01-01T${formData.check_out_time}`).format("hh") : "12"}
                            onChange={(e) => {
                              const h = e.target.value;
                              const m = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("mm");
                              const ampm = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("A");
                              const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                              const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                              setFormData(p => ({ ...p, check_out_time: newTime }));
                            }}
                            IconComponent={() => null}
                            sx={{
                              ...darkField,
                              width: '32px',
                              '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '13px', pr: '0px !important' }
                            }}
                            MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
                          >
                            {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
                              <MenuItem key={h} value={h} sx={{ fontSize: '12px' }}>{h}</MenuItem>
                            ))}
                          </Select>
                          <Typography sx={{ color: '#ffffff', fontSize: '13px' }}>:</Typography>
                          {/* Minute Select */}
                          <Select
                            size="small"
                            disabled={isUserRole}
                            value={formData.check_out_time ? dayjs(`2024-01-01T${formData.check_out_time}`).format("mm") : "00"}
                            onChange={(e) => {
                              const m = e.target.value;
                              const h = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("hh");
                              const ampm = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("A");
                              const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                              const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                              setFormData(p => ({ ...p, check_out_time: newTime }));
                            }}
                            IconComponent={() => null}
                            sx={{
                              ...darkField,
                              width: '32px',
                              '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '13px', pr: '0px !important' }
                            }}
                            MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
                          >
                            {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
                              <MenuItem key={m} value={m} sx={{ fontSize: '12px' }}>{m}</MenuItem>
                            ))}
                          </Select>
                          {/* AM/PM Select */}
                          <Select
                            size="small"
                            disabled={isUserRole}
                            value={formData.check_out_time ? dayjs(`2024-01-01T${formData.check_out_time}`).format("A") : "AM"}
                            onChange={(e) => {
                              const ampm = e.target.value;
                              const h = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("hh");
                              const m = dayjs(`2024-01-01T${formData.check_out_time || "00:00:00"}`).format("mm");
                              const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                              const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                              setFormData(p => ({ ...p, check_out_time: newTime }));
                            }}
                            IconComponent={() => null}
                            sx={{
                              ...darkField,
                              ml: 0.5,
                              width: '55px',
                              '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' }
                            }}
                            MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff' } } }}
                          >
                            <MenuItem value="AM" sx={{ fontSize: '12px' }}>AM</MenuItem>
                            <MenuItem value="PM" sx={{ fontSize: '12px' }}>PM</MenuItem>
                          </Select>
                        </Box>
                      </Box>
                    </Box>
                  );
                })()}
                <Box sx={{ ml: 1, width: '200px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <FormControlLabel
                    control={<Checkbox size="small" checked={formData.check_out_date === dayjs().format("YYYY-MM-DD")} onChange={(e) => {
                      if (e.target.checked) {
                        isTodayClickedRef.current = true;
                        const today = dayjs().format("YYYY-MM-DD");
                        setFormData(p => ({ ...p, check_out_date: today }));
                      } else if (formData.original_check_out_date) {
                        isTodayClickedRef.current = false;
                        const origDate = formData.original_check_out_date;
                        setFormData(p => ({ ...p, check_out_date: origDate }));
                      }
                    }} sx={{ color: '#3a4a6b', p: 0, '&.Mui-checked': { color: '#4B90FC' } }} />}
                    label={<Typography sx={{ fontSize: '11px', color: '#8faac8', ml: 0.5 }}>Today Date</Typography>}
                  />
                  {isAdminOrSuperAdmin && (
                    <Button
                      onClick={handleOpenTimeModal}
                      sx={{ ...glassBtn('#ad1457', '28px'), fontSize: '11px', px: 1.5, width: 'fit-content' }}
                    >
                      Ch-Out Time Update
                    </Button>
                  )}
                </Box>
              </Grid>

              {/* MIDDLE COLUMN - BILLING & SERVICES */}
              <Grid item xs={7}>
                {/* Room Charge row WITH Oneday Rate inline on the right */}
                <Box sx={{ mb: 1.1, py: 1, width: '200px' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', mb: 0.3 }}>
                    <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Room Charge</Typography>
                    <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Oneday Rate</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <TextField size="small" value={parseFloat(formData.room_charges || 0).toFixed(2)} disabled sx={{ ...darkField, flex: 1, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    <Box sx={{ border: FIELD_BORDER, borderRadius: '0px', px: 1.5, background: FIELD_BG, boxShadow: FIELD_SHADOW, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                      <Typography sx={{ fontSize: '13px', color: '#00e5ff' }}>
                        {/* one night's charge with its tax (gross / nights is wrong when the bill covers more nights than the stay, e.g. a late check-in) */}
                        {(parseFloat(formData.total_charges || 0) > 0 && parseFloat(formData.room_charges || 0) > 0
                          ? parseFloat(formData.room_charges) * parseFloat(formData.total_gross || 0) / parseFloat(formData.total_charges)
                          : parseFloat(formData.total_gross || 0) / Math.max(1, parseInt(formData.no_of_nights || 1))).toFixed(2)}/-
                      </Typography>
                    </Box>
                  </Box>
                </Box>
                {/* Two Column Layout for Billing and Services */}
                <Box sx={{ display: 'flex', gap: 3 }}>
                  {/* Billing Side */}
                  <Box>
                    <Box sx={{ mb: 1.5, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Per Nights</Typography>
                      <TextField fullWidth size="small" value={formData.no_of_nights} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1.4, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Total Charges</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_charges || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Total Tax</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_tax || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Total Groos</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_gross || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Advance</Typography>
                        <Typography onClick={() => setHistoryOpen(!historyOpen)} sx={{ mb: 0.5, fontSize: '10px', color: '#ffb300', cursor: 'pointer', fontWeight: 'bold' }}>History</Typography>
                      </Box>
                      <TextField fullWidth size="small" value={parseFloat(formData.advance_amt || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Balance</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.credit) > 0 ? parseFloat(formData.credit).toFixed(2) : parseFloat(formData.balance_amt || 0).toFixed(2)} disabled
                        sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important', fontWeight: 'bold', fontSize: '14px' }, '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: '#FFAE5F !important', color: '#FFAE5F !important' } }} />
                    </Box>
                  </Box>

                  {/* Services Side */}
                  <Box>
                    {/* hidden copy of the Per Nights row, so Beverages lines up with Total Charges and Addi..Services with Total Tax */}
                    <Box sx={{ mb: 1.5, width: '108px', visibility: 'hidden' }} aria-hidden>
                      <Typography sx={{ mb: 0.5, fontSize: '12px' }}>&nbsp;</Typography>
                      <TextField fullWidth size="small" value="" disabled sx={darkField} />
                    </Box>
                    {/* Beverages: PENDING (unpaid) amount of this stay */}
                    <Box sx={{ mb: 1.4, width: '108px' }}>
                      <Box sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Beverages</Typography>
                        <Typography onClick={() => { setBevHistoryOpen(true); fetchBevSales(); }} sx={{ fontSize: '10px', color: '#ffb300', cursor: 'pointer', fontWeight: 'bold' }}>History</Typography>
                      </Box>
                      <TextField fullWidth size="small" value={bevPendingTotal.toFixed(2)} disabled
                        sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important', fontWeight: 'bold' }, '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: '#FFAE5F !important', color: '#FFAE5F !important' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8', whiteSpace: 'nowrap' }}>Additional</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_service_charges || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1, width: '108px' }}>
                      <Box sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Total Pay</Typography>
                        <Typography onClick={handleOpenServiceHistory} sx={{ fontSize: '10px', color: '#ffb300', cursor: 'pointer', fontWeight: 'bold' }}>History</Typography>
                      </Box>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_service_paid || 0).toFixed(2)} disabled sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }} />
                    </Box>
                    <Box sx={{ mb: 1.2, width: '108px' }}>
                      <Typography sx={{ mb: 0.5, fontSize: '12px', color: '#8faac8' }}>Total Balance</Typography>
                      <TextField fullWidth size="small" value={parseFloat(formData.total_service_balance || 0).toFixed(2)} disabled
                        sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important', fontWeight: 'bold' }, '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: '#FFAE5F !important', color: '#FFAE5F !important' } }} />
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ mb: 1, display: 'flex', alignItems: 'flex-end', gap: 3 }}>
                  <Box sx={{ width: '108px' }}>
                    <Typography sx={{ mb: 0.4, fontSize: '12px', color: '#8faac8' }}>Pay Mode</Typography>
                    <Select
                      fullWidth size="small"
                      sx={darkField}
                      value={
                        (() => {
                          const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");
                          const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";

                          if (isCredited) return "CREDIT";
                          if (formData.payment_status === "PAID") return isCorporate ? "CREDIT" : "CLEAR";
                          if (parseFloat(formData.balance_amt) === 0) return "CLEAR";
                          if (parseFloat(formData.balance_amt) < 0) return "REFUND";

                          return formData.pay_mode || "";
                        })()
                      }
                      onChange={(e) => setFormData(p => ({ ...p, pay_mode: e.target.value }))}
                      disabled={formData.payment_status === "PAID" || parseFloat(formData.balance_amt) <= 0 || isCredited}
                    >
                      <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT MODE</em></MenuItem>
                      {(() => {
                        const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");
                        const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";

                        if (isCredited) return <MenuItem value="CREDIT" sx={{ fontSize: '13px' }}>CREDIT</MenuItem>;
                        if (formData.payment_status === "PAID") {
                          return isCorporate ? <MenuItem value="CREDIT" sx={{ fontSize: '13px' }}>CREDIT</MenuItem> : <MenuItem value="CLEAR" sx={{ fontSize: '13px' }}>CLEAR</MenuItem>;
                        }
                        if (parseFloat(formData.balance_amt) === 0) return <MenuItem value="CLEAR" sx={{ fontSize: '13px' }}>CLEAR</MenuItem>;
                        if (parseFloat(formData.balance_amt) < 0) return <MenuItem value="REFUND" sx={{ fontSize: '13px' }}>REFUND</MenuItem>;

                        return paymentModes.map((m, idx) => {
                          const val = (m.mode_name || m.name || (typeof m === 'string' ? m : ""))?.toUpperCase();
                          return val ? <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem> : null;
                        });
                      })()}
                    </Select>
                  </Box>
                  {/* Settlement Button next to Pay Mode */}
                  {(() => {
                    if (!canDo("checkout-settlement")) return null;
                    // Settlement is only for an additional-services balance (Addi..Services -> Total Balance)
                    const noBalanceToSettle = parseFloat(formData.total_service_balance || 0) <= 0;
                    return (
                      <Button
                        onClick={openSettlementModal}
                        disabled={noBalanceToSettle}
                        sx={{ ...glassBtn('#14b8a6', '32px'), fontSize: '11px', width: '108px', minWidth: '108px', mb: 0 }}
                      >
                        Settlement
                      </Button>
                    );
                  })()}
                </Box>

                {/* Action Buttons - Moved here under Pay Mode */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
                  {(() => {
                    // USER account: only when given Credit / Credit Cancel in Admin Access
                    if (!canDo(isCredited ? "checkout-credit-cancel" : "checkout-credit")) return null;

                    const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");
                    const isCorporate = companyNorm && !companyNorm.includes("WALKIN") && companyNorm !== "HOUSEGUEST";
                    const hasCreditCompany = !!(formData.credit_company || "").trim();
                    // HOUSE GUEST is moved to credit only from Check-In Update (Credit Company); here it gets Credit Cancel only
                    if (companyNorm === "HOUSEGUEST" && !isCredited) return null;
                    const showCredit = isCorporate || hasCreditCompany || companyNorm === "HOUSEGUEST";
                    if (!showCredit) return null;
                    return isCredited ? (
                      <Button onClick={handleCreditToggle} sx={{ ...glassBtn('#be1adb', '32px'), fontSize: '11px', minWidth: '110px' }}>
                        Credit Cancel
                      </Button>
                    ) : (
                      <Button onClick={handleCreditToggle} sx={{ ...glassBtn('#be1adb', '32px'), fontSize: '11px', minWidth: '110px' }}>
                        Credit
                      </Button>
                    );
                  })()}
                  <Button onClick={() => onClose ? onClose() : navigate("/room-master")} sx={{ ...glassBtn('#ff0000', '32px'), fontSize: '11px', minWidth: '80px' }}>
                    Close
                  </Button>
                  {(() => {
                    const userRole = (localStorage.getItem("role") || "").toLowerCase();
                    const isUser = userRole === "user";

                    // HOUSE GUEST: everyone can check out once the booking is in Credit (handleCheckout shows the popup until then)
                    const companyNorm = (formData.company_name || "").toUpperCase().replace(/[\s-]/g, "");

                    if (isUser && isScheduledCheckoutPassed()) {
                      return (
                        <Button
                          onClick={companyNorm === "HOUSEGUEST" && !isCredited ? handleCheckout : handleDummyCheckout}
                          sx={{ ...glassBtn('#8a8a8a', '32px'), fontSize: '11px', minWidth: '100px', cursor: 'pointer !important' }}
                        >
                          Check Out
                        </Button>
                      );
                    }

                    return (
                      <Button onClick={handleCheckout} sx={{ ...glassBtn('#00be0d', '32px'), fontSize: '11px', minWidth: '100px' }}>
                        Check Out
                      </Button>
                    );
                  })()}
                </Box>
              </Grid>


            </Grid>



            {/* only a stay with Print Bill on gets an invoice no */}
            {isPrintBill && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', pr: 10, py: 0, mt: -2 }}>
                <Typography sx={{ fontSize: '12px', color: '#8faac8', mr: 1 }}>Next Invoice No:</Typography>
                <Typography sx={{ fontSize: '12px', color: '#ffb300', fontWeight: 'bold' }}>{formData.invoice_no || formData.next_invoice_no || "---"}</Typography>
              </Box>
            )}

            {/* ADMIN SECTION - Horizontal row */}
            <Box sx={{ mt: 0, pt: 2, pb: 3, width: '100%' }}>
              {(() => {
                // locked unless the account may change the tariff (USER: ticked in Admin Access)
                const isUser = !canDo("checkout-tariff");
                return (
                  <Box sx={{ bgcolor: PANEL_BG, border: PANEL_BORDER, pt: 0.5, pb: 1.5, pl: 2, pr: 1, borderRadius: '0px', width: 'fit-content', opacity: isUser ? 0.7 : 1 }}>
                    <Grid container spacing={1.5} alignItems="center">
                      <Grid item>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Room Charges</Typography>
                        <Box sx={{ width: '80px' }}>
                          <TextField fullWidth size="small" value={formData.room_charges} disabled={isUser} onChange={(e) => {
                            let val = e.target.value.replace(/[^0-9.]/g, '');
                            const parts = val.split('.');
                            if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
                            setFormData(p => ({ ...p, room_charges: val }));
                            handleAutoCalc(formData.include_tax, val, formData.no_of_nights);
                          }} sx={{ ...darkField, '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '25px' }, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', padding: '0px 8px', height: '25px' } }} />
                        </Box>
                      </Grid>
                      <Grid item>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Nights</Typography>
                        <Box sx={{ width: '40px' }}>
                          <TextField fullWidth size="small" value={formData.no_of_nights} disabled={isUser} onChange={(e) => {
                            let val = e.target.value.replace(/[^0-9]/g, '');
                            setFormData(p => ({ ...p, no_of_nights: val }));
                            handleAutoCalc(formData.include_tax, formData.room_charges, val);
                          }} sx={{ ...darkField, '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '25px' }, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', padding: '0px 8px', height: '25px' } }} />
                        </Box>
                      </Grid>
                      <Grid item>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Total Charges</Typography>
                        <Box sx={{ width: '80px' }}>
                          <TextField fullWidth size="small" value={formData.total_charges} disabled sx={{ ...darkField, '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '25px' }, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', padding: '0px 8px', height: '25px' } }} />
                        </Box>
                      </Grid>
                      <Grid item>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Tax</Typography>
                        <Box sx={{ width: '60px' }}>
                          <TextField fullWidth size="small" value={formData.total_tax} disabled sx={{ ...darkField, '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '25px' }, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', padding: '0px 8px', height: '25px' } }} />
                        </Box>
                      </Grid>
                      <Grid item>
                        <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Total Gross</Typography>
                        <Box sx={{ width: '95px' }}>
                          <TextField fullWidth size="small" value={formData.total_gross} disabled
                            sx={{ ...darkField, '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '25px' }, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', padding: '0px 8px', height: '25px', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important', fontWeight: 'bold' }, '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: '#FFAE5F !important', color: '#FFAE5F !important' } }} />
                        </Box>
                      </Grid>
                      <Grid item sx={{ display: 'flex', alignItems: 'center', mt: 2 }}>
                        <FormControlLabel
                          control={<Checkbox size="small" disabled={isUser} checked={!!formData.include_tax} onChange={(e) => {
                            setFormData(p => ({ ...p, include_tax: e.target.checked }));
                            handleAutoCalc(e.target.checked, formData.room_charges, formData.no_of_nights);
                          }} sx={{ color: '#8faac8', p: 2, '&.Mui-checked': { color: '#ffffff' } }} />}
                          label={<Typography sx={{ fontSize: '10px', color: '#ffffff', ml: 0 - 0.8 }}>Include Tax</Typography>}
                        />
                      </Grid>
                      <Grid item sx={{ ml: -3, mt: 1.5, px: 0, py: 0 }}>
                        <Button onClick={saveAdminUpdate} disabled={isUser} sx={{ ...glassBtn('#0eceff', '28px'), fontSize: '11px', px: 2 }}>
                          Update
                        </Button>
                      </Grid>
                    </Grid>
                  </Box>
                );
              })()}
            </Box>
          </Box>
        </Box>
      )}

      {/* Advance History Modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={historyOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: isMobile ? '94%' : 600, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER,
            borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
          }}>
            <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Advance History</Typography>
              <Typography onClick={() => setHistoryOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
            </Box>
            <Box sx={{ p: isMobile ? 1.5 : 3 }}>
              <Box sx={{ maxHeight: '220px', overflowY: 'auto', mb: 2, border: '1px solid #1e2d45', borderRadius: '6px', ...(isMobile ? mobileTableWrap : {}) }}>
                <Table size="small" sx={isMobile ? mobileTableSx : undefined}>
                  <TableHead sx={{ bgcolor: '#0f2133' }}>
                    {isMobile ? (
                      <TableRow>
                        {['Advance Type', 'Mode', 'Amount', 'User Name', 'Date & Time'].map((c) => (
                          <TableCell key={c} align={c === 'Amount' ? 'right' : 'left'} sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>{c}</TableCell>
                        ))}
                      </TableRow>
                    ) : (
                      <TableRow>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Date &amp; Time</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Advance Type</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>User Name</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Mode</TableCell>
                        <TableCell align="right" sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Amount</TableCell>
                      </TableRow>
                    )}
                  </TableHead>
                  <TableBody>
                    {advLoading && advHistory.length === 0 ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ py: 2, color: '#8899bb', fontSize: '11px' }}>Loading history...</TableCell></TableRow>
                    ) : advHistory.length === 0 ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ color: '#8899bb', fontSize: '11px', py: 2 }}>No history found</TableCell></TableRow>
                    ) : (
                      advHistory.map((h, i) => isMobile ? (
                        // phone: Advance Type | Mode | Amount | User Name | Date & Time
                        <TableRow key={h.id || i}>
                          <TableCell sx={{ color: '#ffb74d', fontSize: '11px', fontWeight: 500 }}>{String(h.advance_type || 'ROOM ADVANCE').toUpperCase()}</TableCell>
                          <TableCell sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: '500' }}>{h.pay_mode || 'CASH'}</TableCell>
                          <TableCell align="right" sx={{ color: '#16a34a', fontWeight: 'bold', fontSize: '11px' }}>₹{parseFloat(h.advance_amount || h.amount || 0).toFixed(2)}</TableCell>
                          <TableCell sx={{ color: '#00e5ff', fontSize: '11px', fontWeight: 500 }}>{h.reserved_username || h.reserved_by || h.user_name || h.username || h.user || h.created_by || ''}</TableCell>
                          <TableCell sx={{ color: '#e0e6f0', fontSize: '11px' }}>
                            {dayjs(h.date || h.created_at).format("DD-MM-YYYY")} <span style={{ color: '#8899bb' }}>{h.time || ''}</span>
                          </TableCell>
                        </TableRow>
                      ) : (
                        <TableRow key={h.id || i}>
                          <TableCell sx={{ color: '#e0e6f0', fontSize: '11px' }}>
                            {dayjs(h.date || h.created_at).format("DD-MM-YYYY")} <span style={{ color: '#8899bb' }}>{h.time || ''}</span>
                          </TableCell>
                          <TableCell sx={{ color: '#ffb74d', fontSize: '11px', fontWeight: 500 }}>
                            {String(h.advance_type || 'ROOM ADVANCE').toUpperCase()}
                          </TableCell>
                          <TableCell sx={{ color: '#00e5ff', fontSize: '11px', fontWeight: 500 }}>
                            {h.reserved_username || h.reserved_by || h.user_name || h.username || h.user || h.created_by || ''}
                          </TableCell>
                          <TableCell sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: '500' }}>{h.pay_mode || 'CASH'}</TableCell>
                          <TableCell align="right" sx={{ color: '#16a34a', fontWeight: 'bold', fontSize: '11px' }}>₹{parseFloat(h.advance_amount || h.amount || 0).toFixed(2)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, mb: 3 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '12px', fontWeight: 'bold' }}>TOTAL COLLECTED:</Typography>
                <Typography sx={{ color: isMobile ? '#ffba00' : '#fff', fontSize: '12px', fontWeight: 'bold' }}>
                  ₹{advHistory.reduce((acc, curr) => acc + parseFloat(curr.advance_amount || curr.amount || 0), 0).toFixed(2)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button fullWidth onClick={() => setHistoryOpen(false)} variant="outlined" sx={popBtn('#ff0000', { color: '#fff', bgcolor: '#e91e63', borderColor: '#e91e63', borderRadius: '4px', fontSize: '12px', '&:hover': { bgcolor: '#c2185b' } })}>CLOSE</Button>
              </Box>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Edit a PENDING beverage (from Beverages History) - reloads the box after save / close */}
      <BeveragesModal
        open={!!bevEditSale}
        onClose={() => { setBevEditSale(null); fetchBevSales(); }}
        roomNumber={formData.room_number}
        guestName={formData.check_in_guest_name || formData.guest_name}
        checkInId={id}
        initialEdit={bevEditSale}
      />

      {/* Pending Beverages - check-out blocked */}
      <Modal open={bevBlockOpen} onClose={() => setBevBlockOpen(false)}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: { xs: '90%', sm: 420 }, bgcolor: '#0b1120', color: '#e0e6f0', border: '1px solid #ff5252',
          boxShadow: 24, outline: 'none', overflow: 'hidden'
        }}>
          <Box sx={{ bgcolor: '#c62828', py: 1, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#fff', fontSize: '15px', fontWeight: 'bold' }}>Beverages Pending</Typography>
            <Typography onClick={() => setBevBlockOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
          </Box>
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography sx={{ fontSize: '14px', mb: 1 }}>
              Room <b style={{ color: '#00e5ff' }}>{formData.room_number}</b> has PENDING beverages of
            </Typography>
            <Typography sx={{ fontSize: '22px', fontWeight: 'bold', color: '#FFAE5F', mb: 3 }}>₹{bevPendingTotal.toFixed(2)}</Typography>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button fullWidth onClick={() => { setBevBlockOpen(false); setBevHistoryOpen(true); fetchBevSales(); }} variant="contained"
                sx={popBtn('#0eceff', { bgcolor: '#2C8D8D', fontSize: '12px', '&:hover': { bgcolor: '#24706f' } })}>View Beverages</Button>
              <Button fullWidth onClick={() => setBevBlockOpen(false)} variant="contained"
                sx={popBtn('#ff0000', { bgcolor: '#e91e63', fontSize: '12px', '&:hover': { bgcolor: '#c2185b' } })}>OK</Button>
            </Box>
          </Box>
        </Box>
      </Modal>

      {/* Room Items not returned - asked at check-out */}
      <Modal open={itemsBlockOpen} onClose={() => setItemsBlockOpen(false)}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: { xs: '92%', sm: 460 }, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER,
          boxShadow: 24, outline: 'none', overflow: 'hidden'
        }}>
          {/* same header bar as the Check Out page */}
          <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Room Items Not Returned</Typography>
            <Typography onClick={() => setItemsBlockOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
          </Box>
          <Box sx={{ p: 2.5 }}>
            <Typography sx={{ fontSize: '13px', mb: 1.5, textAlign: 'center' }}>
              Room <b style={{ color: '#00e5ff' }}>{formData.room_number}</b> has these items pending:
            </Typography>
            <Box sx={{ border: '1px solid #4D5E69', mb: 2 }}>
              {roomItemsPending.map((r) => (
                <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', px: 1.5, py: 0.8, borderBottom: '1px solid #1d2a3a' }}>
                  <Typography sx={{ flex: 1, fontSize: '13px', fontWeight: 700, color: '#fff' }}>{r.item_name}</Typography>
                  <Typography sx={{ width: 50, fontSize: '13px', color: '#FFAE5F', fontWeight: 700 }}>x {r.qty}</Typography>
                  <Button size="small" disabled={itemsBusy} onClick={() => returnRoomItem(r)}
                    sx={popBtn('#00be0d', { ...glassBtn('#00be0d', '26px'), fontSize: '11px', minWidth: '70px', mb: 0 })}>Return</Button>
                </Box>
              ))}
              {roomItemsPending.length === 0 && (
                <Typography sx={{ fontSize: '12px', color: '#4caf50', textAlign: 'center', py: 1 }}>All items returned</Typography>
              )}
            </Box>
            {/* row-reverse: the green (All Returned) button sits on the right */}
            <Box sx={{ display: 'flex', flexDirection: 'row-reverse', gap: 1.5 }}>
              <Button disabled={itemsBusy}
                onClick={async () => { if (roomItemsPending.length && !(await returnAllRoomItems())) return; itemsAckRef.current = true; setItemsBlockOpen(false); handleCheckout(); }}
                sx={popBtn('#00be0d', { ...glassBtn('#00be0d', '32px'), fontSize: '11px', minWidth: '170px', px: 2, mb: 0 })}>
                {roomItemsPending.length ? 'All Returned & Check Out' : 'Check Out'}
              </Button>
              {/* admin / super admin only: keep the items pending (does not check out) */}
              {roomItemsPending.length > 0 && (localStorage.getItem("role") || "").toLowerCase() !== "user" && (
                <Button disabled={itemsBusy} onClick={markRoomItemsPending}
                  sx={popBtn('#ff9800', { ...glassBtn('#ff9800', '32px'), fontSize: '11px', minWidth: '130px', px: 2, mb: 0 })}>Pending</Button>
              )}
            </Box>
          </Box>
        </Box>
      </Modal>

      {/* Beverages History Modal */}
      <Modal open={bevHistoryOpen} onClose={() => setBevHistoryOpen(false)} closeAfterTransition BackdropComponent={Backdrop} BackdropProps={{ timeout: 500 }}>
        <Fade in={bevHistoryOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: { xs: '92%', sm: 640 }, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER,
            borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
          }}>
            <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Beverages History — Room {formData.room_number}</Typography>
              <Typography onClick={() => setBevHistoryOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
            </Box>
            <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
              <Box sx={{ maxHeight: '280px', overflowY: 'auto', mb: 2, border: '1px solid #1e2d45', ...(isMobile ? mobileTableWrap : {}) }}>
                <Table size="small" sx={isMobile ? mobileTableSx : undefined}>
                  <TableHead sx={{ bgcolor: '#0f2133' }}>
                    <TableRow>
                      {['Date & Time', 'Item', 'Qty', 'Pay Mode', 'User Name', 'Amount', 'Edit'].map((h) => (
                        <TableCell key={h} sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {bevLoading && bevSales.length === 0 ? (
                      <TableRow><TableCell colSpan={7} align="center" sx={{ py: 2, color: '#8899bb', fontSize: '11px' }}>Loading...</TableCell></TableRow>
                    ) : bevSales.length === 0 ? (
                      <TableRow><TableCell colSpan={7} align="center" sx={{ py: 2, color: '#8899bb', fontSize: '11px' }}>No beverages for this stay</TableCell></TableRow>
                    ) : (
                      bevSales.map((s) => {
                        const mode = String(s.pay_mode || '').toUpperCase();
                        return (
                          <TableRow key={s.id}>
                            <TableCell sx={{ color: '#e0e6f0', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap' }}>{s.created_at ? dayjs(s.created_at).format('DD-MM-YYYY hh:mm A') : s.sale_date}</TableCell>
                            <TableCell sx={{ color: '#ffd700', fontSize: '11px', fontWeight: 500, textAlign: 'center' }}>{s.item_name}</TableCell>
                            <TableCell sx={{ color: '#e0e6f0', fontSize: '11px', textAlign: 'center' }}>{s.qty}</TableCell>
                            <TableCell sx={{ color: mode === 'PENDING' ? '#ff5252' : '#4B90FC', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' }}>{mode}</TableCell>
                            <TableCell sx={{ color: '#e0e6f0', fontSize: '11px', textAlign: 'center', textTransform: 'uppercase' }}>{s.user_name || '--'}</TableCell>
                            <TableCell sx={{ color: mode === 'PENDING' ? '#FFAE5F' : '#16a34a', fontWeight: 'bold', fontSize: '11px', textAlign: 'center' }}>₹{parseFloat(s.amount || 0).toFixed(2)}</TableCell>
                            <TableCell sx={{ textAlign: 'center', py: 0 }}>
                              {mode === 'PENDING' && (
                                <IconButton size="small" title="Edit" onClick={() => { setBevHistoryOpen(false); setBevEditSale(s); }} sx={{ color: '#ffb300', p: 0.5 }}>
                                  <EditIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, mb: 0.5 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '12px', fontWeight: 'bold' }}>TOTAL PAID:</Typography>
                <Typography sx={{ color: '#16a34a', fontSize: '12px', fontWeight: 'bold' }}>
                  ₹{bevSales.filter((s) => ['CASH', 'UPI', 'CARD'].includes(String(s.pay_mode || '').toUpperCase())).reduce((a, s) => a + parseFloat(s.amount || 0), 0).toFixed(2)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, mb: 3 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '12px', fontWeight: 'bold' }}>PENDING:</Typography>
                <Typography sx={{ color: '#FFAE5F', fontSize: '12px', fontWeight: 'bold' }}>₹{bevPendingTotal.toFixed(2)}</Typography>
              </Box>
              <Button fullWidth onClick={() => setBevHistoryOpen(false)} variant="outlined" sx={popBtn('#ff0000', { color: '#fff', bgcolor: '#e91e63', borderColor: '#e91e63', borderRadius: '4px', fontSize: '12px', '&:hover': { bgcolor: '#c2185b' } })}>CLOSE</Button>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Additional Services History Modal */}
      <Modal
        open={serviceHistoryOpen}
        onClose={() => setServiceHistoryOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={serviceHistoryOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: { xs: '92%', sm: 550 }, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER,
            borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
          }}>
            <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Additional Services History</Typography>
              <Typography onClick={() => setServiceHistoryOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
            </Box>
            <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
              <Box sx={{ maxHeight: '250px', overflowY: 'auto', mb: 2, border: '1px solid #1e2d45', borderRadius: '0px', ...(isMobile ? mobileTableWrap : {}) }}>
                <Table size="small" sx={isMobile ? mobileTableSx : undefined}>
                  <TableHead sx={{ bgcolor: '#0f2133' }}>
                    <TableRow>
                      <TableCell sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>Receipt</TableCell>
                      <TableCell sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>Payment Type</TableCell>
                      <TableCell sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>Pay Mode</TableCell>
                      <TableCell sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>User Name</TableCell>
                      <TableCell align="right" sx={{ color: '#b5d3e3', fontWeight: 'normal', fontSize: '11px', textAlign: 'center', borderBottom: '1px solid #2a5566' }}>Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {serviceHistoryLoading && serviceHistoryData.length === 0 ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ py: 2, color: '#8899bb', fontSize: '11px' }}>Loading history...</TableCell></TableRow>
                    ) : serviceHistoryData.length === 0 ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ color: '#8899bb', fontSize: '11px', py: 2 }}>No service history found</TableCell></TableRow>
                    ) : (
                      serviceHistoryData.map((h, i) => (
                        <TableRow key={h.id || i}>
                          <TableCell sx={{ color: '#e0e6f0', fontSize: '11px', textAlign: 'center' }}>
                            {h.receipt_no || `ADV-${String(h.id || i + 1).padStart(5, '0')}`}
                          </TableCell>
                          <TableCell sx={{ color: '#00e5ff', fontSize: '11px', fontWeight: 500, textAlign: 'center' }}>
                            {h.service_name}
                          </TableCell>
                          <TableCell sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: '500', textAlign: 'center' }}>
                            {h.payment_mode || 'CASH'}
                          </TableCell>
                          <TableCell sx={{ color: '#e0e6f0', fontSize: '11px', textAlign: 'center', textTransform: 'uppercase' }}>
                            {formatUserName(h.tariff_by || h.user_name || "--")}
                          </TableCell>
                          <TableCell align="right" sx={{ color: '#16a34a', fontWeight: 'bold', fontSize: '11px', textAlign: 'center' }}>
                            ₹{parseFloat(h.present_paid || h.total_charges || 0).toFixed(2)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, mb: 3 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '12px', fontWeight: 'bold' }}>TOTAL COLLECTED:</Typography>
                <Typography sx={{ color: '#fff', fontSize: '12px', fontWeight: 'bold' }}>
                  ₹{serviceHistoryData.reduce((acc, curr) => acc + parseFloat(curr.present_paid || curr.total_charges || 0), 0).toFixed(2)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button fullWidth onClick={() => setServiceHistoryOpen(false)} variant="outlined" sx={popBtn('#ff0000', { color: '#fff', bgcolor: '#e91e63', borderColor: '#e91e63', borderRadius: '4px', fontSize: '12px', '&:hover': { bgcolor: '#c2185b' } })}>CLOSE</Button>
              </Box>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* AC Confirmation Modal */}
      <Modal
        open={acModalOpen}
        onClose={() => setAcModalOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={acModalOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 320, bgcolor: '#0e1729', border: '2px solid #3a4a6b', borderRadius: '12px',
            boxShadow: '0 0 20px rgba(75, 144, 252, 0.3)', p: 3, textAlign: 'center', outline: 'none'
          }}>
            <Box sx={{ mb: 2 }}>
              <img
                src="/ac_switch_off_icon.png"
                alt="AC Off"
                style={{ width: '120px', height: '120px', objectFit: 'contain' }}
                onError={(e) => {
                  if (e.target.src.indexOf('flaticon') === -1) {
                    e.target.src = 'https://cdn-icons-png.flaticon.com/512/1004/1004653.png';
                  }
                }}
              />
            </Box>
            <Typography sx={{ color: '#ffffff', fontSize: '16px', fontWeight: 'bold', mb: 1 }}>
              AC Switch is OFF?
            </Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 3 }}>
              Please ensure the air conditioner is turned off before proceeding with checkout.
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                onClick={() => setAcModalOpen(false)}
                sx={popBtn('#ff0000', { bgcolor: '#dc3545', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                No
              </Button>
              <Button
                onClick={() => {
                  setAcModalOpen(false);
                  setCollectItemsModalOpen(true);
                }}
                sx={popBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                Yes
              </Button>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Collect Items Confirmation Modal */}
      <Modal
        open={collectItemsModalOpen}
        onClose={() => setCollectItemsModalOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={collectItemsModalOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 320, bgcolor: '#0e1729', border: '2px solid #3a4a6b', borderRadius: '12px',
            boxShadow: '0 0 20px rgba(75, 144, 252, 0.3)', p: 3, textAlign: 'center', outline: 'none'
          }}>
            <Box sx={{ mb: 2 }}>
              <Typography sx={{ fontSize: '64px', lineHeight: 1.2 }}>&#129523;</Typography>
            </Box>
            <Typography sx={{ color: '#ffffff', fontSize: '16px', fontWeight: 'bold', mb: 1 }}>
              Collect all items?
            </Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 3 }}>
              Please ensure all guest items and belongings are collected before checkout.
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                onClick={() => setCollectItemsModalOpen(false)}
                sx={popBtn('#ff0000', { bgcolor: '#dc3545', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                No
              </Button>
              <Button
                onClick={() => {
                  setCollectItemsModalOpen(false);
                  checkAllOutThenCheckout();
                }}
                sx={popBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                Yes
              </Button>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Collect ALL OUT Confirmation Modal (only when the room was given one) */}
      <Modal
        open={collectAllOutModalOpen}
        onClose={() => setCollectAllOutModalOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={collectAllOutModalOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 320, bgcolor: '#0e1729', border: '2px solid #3a4a6b', borderRadius: '12px',
            boxShadow: '0 0 20px rgba(75, 144, 252, 0.3)', p: 3, textAlign: 'center', outline: 'none'
          }}>
            <Box sx={{ mb: 2 }}>
              <img
                src="/images/allout.jpeg"
                alt="Collect ALL OUT"
                style={{ width: '120px', height: '120px', objectFit: 'contain' }}
                onError={(e) => {
                  if (e.target.src.indexOf('amazon') === -1) {
                    e.target.src = 'https://m.media-amazon.com/images/I/61k1jY12L-L.jpg';
                  }
                }}
              />
            </Box>
            <Typography sx={{ color: '#ffffff', fontSize: '16px', fontWeight: 'bold', mb: 1 }}>
              Collect ALL OUT
            </Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 3 }}>
              Room {formData.room_number}: ALL OUT was given to this room. Is it collected?
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                onClick={() => setCollectAllOutModalOpen(false)}
                sx={popBtn('#ff0000', { bgcolor: '#dc3545', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                No
              </Button>
              <Button
                onClick={() => {
                  setCollectAllOutModalOpen(false);
                  checkBreakfastThenCheckout();
                }}
                sx={popBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none' })}
              >
                Yes
              </Button>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Complimentary Breakfast popup (CP guest: today's breakfast not marked, or marked NO) */}
      <Modal open={!!breakfastAlert} onClose={() => setBreakfastAlert(null)} closeAfterTransition BackdropComponent={Backdrop} BackdropProps={{ timeout: 500 }}>
        <Fade in={!!breakfastAlert}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 340, bgcolor: '#0e1729', border: '2px solid #3a4a6b', borderRadius: '12px',
            boxShadow: '0 0 20px rgba(255, 215, 0, 0.3)', p: 3, textAlign: 'center', outline: 'none'
          }}>
            <Typography sx={{ fontSize: '46px', lineHeight: 1, mb: 1 }}>🍳</Typography>
            <Typography sx={{ color: '#ffd700', fontSize: '16px', fontWeight: 'bold', mb: 1 }}>
              {breakfastAlert?.marked ? "Breakfast not taken" : "Breakfast not marked"}
            </Typography>
            <Typography sx={{ color: '#ffffff', fontSize: '13px', mb: 0.5 }}>
              Room {breakfastAlert?.room_no} · {breakfastAlert?.date}
            </Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 2 }}>
              {breakfastAlert?.marked
                ? `${breakfastAlert.not_ate} of ${breakfastAlert.persons} guest(s) did not take the complimentary breakfast (marked NO).`
                : "Complimentary breakfast YES / NO is not marked for this CP guest today."}
            </Typography>

            {/* mark / change here: YES = everyone ate, NO = how many did not eat */}
            <Box sx={{ border: '1px solid #3a4a6b', borderRadius: '8px', p: 1.5, mb: 2.5 }}>
              <Typography sx={{ color: '#ffffff', fontSize: '12px', fontWeight: 'bold', mb: 1 }}>
                Breakfast taken? ({breakfastAlert?.persons} guest(s))
              </Typography>
              {breakfastNoCount === null ? (
                <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center' }}>
                  <Button
                    disabled={breakfastSaving}
                    onClick={() => markBreakfastAndCheckout(0)}
                    sx={popBtn('#00be0d', { bgcolor: '#2e7d32', color: '#fff', fontWeight: 'bold', fontSize: '12px', px: 3, '&:hover': { bgcolor: '#1b5e20' } })}
                  >
                    YES
                  </Button>
                  <Button
                    disabled={breakfastSaving}
                    onClick={() => setBreakfastNoCount(String(breakfastAlert?.not_ate || breakfastAlert?.persons || 0))}
                    sx={popBtn('#ff0000', { bgcolor: '#c62828', color: '#fff', fontWeight: 'bold', fontSize: '12px', px: 3, '&:hover': { bgcolor: '#8e0000' } })}
                  >
                    NO
                  </Button>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <Typography sx={{ color: '#f87171', fontSize: '12px' }}>Did not eat:</Typography>
                  <input
                    type="number"
                    min={0}
                    max={breakfastAlert?.persons || 0}
                    autoFocus
                    value={breakfastNoCount}
                    onChange={(e) => setBreakfastNoCount(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && markBreakfastAndCheckout(breakfastNoCount)}
                    style={{ width: 56, height: 30, textAlign: 'center', background: '#070E1A', color: '#fff', border: '1px solid #3a4a6b', borderRadius: 4, fontWeight: 'bold' }}
                  />
                  <Button
                    disabled={breakfastSaving}
                    onClick={() => markBreakfastAndCheckout(breakfastNoCount)}
                    sx={popBtn('#ff0000', { bgcolor: '#c62828', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 2, '&:hover': { bgcolor: '#8e0000' } })}
                  >
                    {breakfastSaving ? "Saving..." : "Save & Check Out"}
                  </Button>
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                onClick={() => { setBreakfastAlert(null); setBreakfastNoCount(null); }}
                sx={popBtn('#ff0000', { bgcolor: '#dc3545', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none', '&:hover': { bgcolor: '#b02a37' } })}
              >
                Back
              </Button>
              <Button
                onClick={() => { setBreakfastAlert(null); handleCheckoutActual(); }}
                sx={popBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', fontWeight: 'bold', fontSize: '11px', px: 3, textTransform: 'none', '&:hover': { bgcolor: '#1e7e34' } })}
              >
                Continue Check Out
              </Button>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Refund Form Modal */}
      <Modal
        open={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={refundModalOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 400, maxWidth: '94vw', maxHeight: '94vh', overflowY: 'auto', bgcolor: '#0e1729', border: '2px solid #28a745', borderRadius: '12px',
            boxShadow: '0 0 30px rgba(40, 167, 69, 0.3)', p: 0, outline: 'none'
          }}>
            <Box sx={{ bgcolor: '#28a745', py: 1.5, px: 3 }}>
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '16px' }}>Balance Refund Form</Typography>
            </Box>

            <Box sx={{ p: 3 }}>
              <Typography sx={{ color: '#8faac8', fontSize: '13px', mb: 3 }}>
                Guest has an overpaid balance of <b style={{ color: '#ffd700' }}>₹{refundData.refund_amount}</b>. Please record the refund details.
              </Typography>

              {refundAccounts.length > 0 && (
                <Box sx={{ mb: 2 }}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Account Name:</Typography>
                  <Select fullWidth size="small" value={refundData.expense_account_id} displayEmpty sx={darkField}
                    onChange={(e) => { const v = e.target.value; setRefundData(p => ({ ...p, expense_account_id: v, pay_mode: refundModeFor(refundAccounts, v, p.pay_mode) })); }}>
                    <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT ACCOUNT</em></MenuItem>
                    {refundAccounts.map((a) => <MenuItem key={a.id} value={a.id} sx={{ fontSize: '13px' }}>{a.account_name}</MenuItem>)}
                  </Select>
                </Box>
              )}

              <Box sx={{ mb: 2 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Refund Amount:</Typography>
                <TextField fullWidth size="small" value={refundData.refund_amount} disabled sx={darkField} />
              </Box>

              <Box sx={{ mb: 2 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Pay Mode:</Typography>
                <Select fullWidth size="small" value={refundData.pay_mode || ""} onChange={(e) => setRefundData(p => ({ ...p, pay_mode: e.target.value }))} displayEmpty sx={darkField}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>{refundAccounts.length > 0 && !refundData.expense_account_id ? 'SELECT ACCOUNT FIRST' : 'SELECT MODE'}</em></MenuItem>
                  {refundModes(refundAccounts, refundData.expense_account_id).map((m) => <MenuItem key={m} value={m} sx={{ fontSize: '13px' }}>{m}</MenuItem>)}
                </Select>
              </Box>

              {refundData.pay_mode !== "CASH" && (
                <>
                  <Box sx={{ mb: 2 }}>
                    <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Phone/UPI Number:</Typography>
                    <TextField fullWidth size="small" value={refundData.phone_pay_number} onChange={(e) => setRefundData(p => ({ ...p, phone_pay_number: e.target.value }))} sx={darkField} />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Paid To:</Typography>
                    <TextField fullWidth size="small" value={refundData.phone_pay_name} onChange={(e) => setRefundData(p => ({ ...p, phone_pay_name: e.target.value }))} sx={darkField} />
                  </Box>
                </>
              )}

              <Box sx={{ mb: 2 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '11px', mb: 0.5 }}>Remarks:</Typography>
                <TextField fullWidth multiline rows={2} size="small" value={refundData.remarks} onChange={(e) => setRefundData(p => ({ ...p, remarks: e.target.value }))} sx={darkField} />
              </Box>

              <Box sx={{ display: 'flex', gap: 2, mt: 4 }}>
                <Button fullWidth onClick={() => setRefundModalOpen(false)} sx={popBtn('#6b7f8c', { color: '#8faac8', fontWeight: 'bold', textTransform: 'none' })}>Cancel</Button>
                <Button fullWidth onClick={handleRefundSubmit} disabled={refundSaving} variant="contained" sx={popBtn('#00be0d', { bgcolor: '#28a745', fontWeight: 'bold', textTransform: 'none', '&:hover': { bgcolor: '#218838' } })}>Record Refund</Button>
              </Box>
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Settlement Modal */}
      <Modal
        open={settlementModalOpen}
        onClose={() => setSettlementModalOpen(false)}
        closeAfterTransition
        BackdropComponent={Backdrop}
        BackdropProps={{ timeout: 500 }}
      >
        <Fade in={settlementModalOpen}>
          <Box sx={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 420, bgcolor: '#0e1729', border: '2px solid #2C8D8D', borderRadius: '8px',
            boxShadow: '0 0 30px rgba(44,141,141,0.35)', p: 0, outline: 'none', overflow: 'hidden'
          }}>
            {/* Header */}
            <Box sx={{ bgcolor: '#1a6b5a', py: 1.2, px: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '15px' }}>Settlement — Present Room Status</Typography>
              <Button onClick={() => setSettlementModalOpen(false)} sx={{ color: '#fff', minWidth: 'auto', p: 0, fontSize: '18px', lineHeight: 1 }}>✕</Button>
            </Box>

            <Box sx={{ p: 3 }}>
              {settlementLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                  <CircularProgress size={32} sx={{ color: '#2C8D8D' }} />
                </Box>
              ) : (
                <>
                  {/* Addi Services - Always showing formData to ensure user sees current state */}
                  <Typography sx={{ color: '#cca64d', fontSize: '13px', fontWeight: 'bold', mb: 1.5 }}>Additional Services</Typography>
                  <Box sx={{ bgcolor: '#111c31', border: '1px solid #1c2b4d', borderRadius: '4px', p: 1.5, mb: 2 }}>
                    {[
                      { label: 'Addi.. Amt', value: formData.total_service_charges, color: '#fff' },
                      { label: 'Addi.. Pay', value: formData.total_service_paid, color: '#fff' },
                      { label: 'Balance', value: formData.total_service_balance, color: '#FFDE00' },
                    ].map(row => (
                      <Box key={row.label} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.8, px: 0.5 }}>
                        <Typography sx={{ color: '#8faac8', fontSize: '12px' }}>{row.label}</Typography>
                        <Typography sx={{ color: row.color, fontSize: '13px', fontWeight: row.color !== '#fff' ? 'bold' : 'normal' }}>
                          ₹{parseFloat(row.value || 0).toFixed(2)}
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  {/* Overall Check-in Summary (Optional highlight) */}
                  <Box sx={{ bgcolor: 'rgba(255, 136, 0, 0.05)', border: '1px solid rgba(255, 136, 0, 0.2)', borderRadius: '4px', p: 1, mb: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Total Form Balance</Typography>
                      <Typography sx={{ color: '#ffb300', fontSize: '12px', fontWeight: 'bold' }}>₹{parseFloat(formData.balance_amt || 0).toFixed(2)}</Typography>
                    </Box>
                  </Box>

                  {!settlementLedger && !settlementLoading && (
                    <Typography sx={{ color: '#ff4d4d', fontSize: '10px', mb: 2, textAlign: 'center', bgcolor: 'rgba(255,0,0,0.1)', py: 0.5 }}>
                      Note: Ledger record not found. Only form balance will be settled.
                    </Typography>
                  )}

                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Button fullWidth onClick={() => setSettlementModalOpen(false)}
                      sx={popBtn('#6b7f8c', { color: '#8faac8', fontWeight: 'bold', textTransform: 'none', border: '1px solid #3a4a6b' })}
                    >Cancel</Button>
                    <Button fullWidth onClick={handleSettleNow} disabled={settling} variant="contained"
                      sx={popBtn('#0eceff', { bgcolor: '#1a6b5a', fontWeight: 'bold', textTransform: 'none', '&:hover': { bgcolor: '#145a48' } })}
                    >{settling ? 'Settling...' : 'Settle Now'}</Button>
                  </Box>
                </>
              )}
            </Box>
          </Box>
        </Fade>
      </Modal>

      {/* Visiting History Modal */}
      <Modal open={visitingHistoryOpen} onClose={() => setVisitingHistoryOpen(false)}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: { xs: '90%', sm: 500 }, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER,
          borderRadius: '8px', boxShadow: 24, p: 2, outline: 'none'
        }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, borderBottom: '1px solid #3a4a6b', pb: 1 }}>
            <Typography sx={{ color: '#00e5ff', fontSize: '16px', fontWeight: 'bold' }}>Visiting History</Typography>
            <Typography onClick={() => setVisitingHistoryOpen(false)} sx={{ cursor: 'pointer', fontSize: '18px', color: '#fff' }}>✕</Typography>
          </Box>
          {visitingLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
          ) : visitingHistoryData.length === 0 ? (
            <Typography sx={{ color: '#8899bb', py: 3, textAlign: 'center' }}>No visiting history found for this guest phone number.</Typography>
          ) : (
            <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#0f2133' }}>
                  <TableRow>
                    <TableCell sx={{ color: '#b5d3e3', fontSize: '11px', fontWeight: 'normal', borderBottom: '1px solid #2a5566' }}>Room</TableCell>
                    <TableCell sx={{ color: '#b5d3e3', fontSize: '11px', fontWeight: 'normal', borderBottom: '1px solid #2a5566' }}>Check-In</TableCell>
                    <TableCell sx={{ color: '#b5d3e3', fontSize: '11px', fontWeight: 'normal', borderBottom: '1px solid #2a5566' }}>Check-Out</TableCell>
                    <TableCell sx={{ color: '#b5d3e3', fontSize: '11px', fontWeight: 'normal', borderBottom: '1px solid #2a5566' }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visitingHistoryData.map((v, i) => (
                    <TableRow key={i}>
                      <TableCell sx={{ color: '#fff', fontSize: '11px' }}>{v.room_number}</TableCell>
                      <TableCell sx={{ color: '#fff', fontSize: '11px' }}>{v.check_in_date}</TableCell>
                      <TableCell sx={{ color: '#fff', fontSize: '11px' }}>{v.check_out_date}</TableCell>
                      <TableCell sx={{ color: '#00e5ff', fontSize: '11px', fontWeight: 'bold' }}>{v.status || 'Checked-In'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => setVisitingHistoryOpen(false)} variant="contained" sx={popBtn('#ff0000', { bgcolor: '#dc3545', fontSize: '12px' })}>Close</Button>
          </Box>
        </Box>
      </Modal>

      {/* CREDIT MASTER MODAL (same as Check-In Update) */}
      {isCreditMasterOpen && (
        <Box sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', bgcolor: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
          <Box sx={{ width: '450px', maxWidth: '100%', bgcolor: '#0e1729', borderRadius: '4px', border: '2px solid #3a4a6b', overflow: 'hidden' }}>
            <Box sx={{ p: 2, bgcolor: '#1a2a4a', display: 'flex', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '14px' }}>CREDIT COMPANY MASTER</Typography>
              <Typography onClick={() => setIsCreditMasterOpen(false)} sx={{ color: '#8899bb', cursor: 'pointer' }}>✕</Typography>
            </Box>
            <Box sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                <TextField fullWidth size="small" value={newCompanyName} placeholder={editingCompany ? "Edit company name" : "New company name"}
                  onChange={(e) => setNewCompanyName(e.target.value.toUpperCase())}
                  onKeyDown={(e) => { if (e.key === 'Enter') (editingCompany ? handleUpdateCreditCompany() : handleAddCreditCompany()); }}
                  sx={darkField} />
                {editingCompany ? (
                  <>
                    <Button onClick={handleUpdateCreditCompany} sx={popBtn('#00be0d', { bgcolor: '#1976d2', color: '#fff', '&:hover': { bgcolor: '#1565c0' } })}>Save</Button>
                    <Button onClick={() => { setEditingCompany(null); setNewCompanyName(''); }} sx={popBtn('#6b7f8c', { color: '#8899bb', minWidth: 0 })}>Cancel</Button>
                  </>
                ) : (
                  <Button onClick={handleAddCreditCompany} sx={popBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', '&:hover': { bgcolor: '#1e7e34' } })}>Add</Button>
                )}
              </Box>

              <Box sx={{ border: '1px solid #3a4a6b', borderRadius: '4px', maxHeight: '300px', overflowY: 'auto', mb: 2 }}>
                {creditCompanies.length === 0 ? (
                  <Typography sx={{ color: '#8899bb', fontSize: '12px', p: 1.5, textAlign: 'center' }}>No credit companies yet</Typography>
                ) : [...creditCompanies]
                  .sort((a, b) => String(a.company_name || '').localeCompare(String(b.company_name || '')))
                  .map((c, i) => (
                    <Box key={c.id} sx={{
                      display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6,
                      borderBottom: '1px solid #1c2b4d',
                      bgcolor: editingCompany?.id === c.id ? 'rgba(25,118,210,0.25)' : (i % 2 ? 'rgba(255,255,255,0.02)' : 'transparent'),
                    }}>
                      <Typography sx={{ color: '#fff', fontSize: '13px', fontWeight: 500, flex: 1 }}>{c.company_name}</Typography>
                      <Button size="small" onClick={() => { setEditingCompany(c); setNewCompanyName(c.company_name || ''); }}
                        sx={{ minWidth: 0, px: 1, py: 0, height: 24, fontSize: '11px', fontWeight: 'bold', color: '#fff', bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}>
                        Edit
                      </Button>
                      <Button size="small" onClick={() => handleDeleteCreditCompany(c.id, c.company_name)}
                        sx={{ minWidth: 0, px: 1, py: 0, height: 24, fontSize: '11px', fontWeight: 'bold', color: '#fff', bgcolor: '#d32f2f', '&:hover': { bgcolor: '#b71c1c' } }}>
                        Delete
                      </Button>
                    </Box>
                  ))}
              </Box>
              <Button onClick={() => setIsCreditMasterOpen(false)} sx={popBtn('#ff0000', { bgcolor: '#d32f2f', color: '#fff' })}>Close</Button>
            </Box>
          </Box>
        </Box>
      )}

      {/* Tariff Change Modal */}
      <Modal open={tariffModalOpen} onClose={() => setTariffModalOpen(false)}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 320, bgcolor: '#0b1120', color: '#e0e6f0', border: '1.5px solid #ad1457',
          borderRadius: '8px', boxShadow: 24, p: 2.5, outline: 'none'
        }}>
          <Typography sx={{ color: '#fff', fontSize: '16px', fontWeight: 'bold', mb: 2 }}>Tariff Change (Oneday Rate)</Typography>
          <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 1 }}>Enter New Room Charge per Night:</Typography>
          <TextField
            fullWidth size="small" type="number"
            value={newTariff}
            onChange={(e) => setNewTariff(e.target.value)}
            sx={{ ...darkField, mb: 3 }}
          />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth onClick={() => setTariffModalOpen(false)} sx={popBtn('#6b7f8c', { color: '#fff', border: '1px solid #576478' })}>Cancel</Button>
            <Button fullWidth onClick={handleSaveTariff} variant="contained" sx={popBtn('#00be0d', { bgcolor: '#ad1457', '&:hover': { bgcolor: '#880e4f' } })}>Update Rate</Button>
          </Box>
        </Box>
      </Modal>

      {/* Check-Out Time Update Modal */}
      <Modal open={timeModalOpen} onClose={() => setTimeModalOpen(false)}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 340, bgcolor: '#0b1120', color: '#e0e6f0', border: '1.5px solid #ad1457',
          borderRadius: '8px', boxShadow: 24, p: 2.5, outline: 'none'
        }}>
          <Typography sx={{ color: '#fff', fontSize: '16px', fontWeight: 'bold', mb: 2 }}>
            Check-Out Time Update
          </Typography>
          <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 1 }}>
            Select Check-Out Time:
          </Typography>

          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1.5, bgcolor: '#0c1b33', border: '1.5px solid #00a8e8', p: 1, borderRadius: '6px' }}>
            <Select
              size="small"
              value={parseTimeString(timeModalValue).hour}
              onChange={(e) => {
                const parsed = parseTimeString(timeModalValue);
                setTimeModalValue(formatTo24h(e.target.value, parsed.minute, parsed.ampm));
              }}
              sx={{ ...darkField, flex: 1, '& .MuiSelect-select': { color: '#00e5ff !important', fontWeight: 'bold' } }}
              MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
            >
              {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
                <MenuItem key={h} value={h}>{h}</MenuItem>
              ))}
            </Select>
            <Typography sx={{ color: '#00e5ff', fontWeight: 'bold' }}>:</Typography>
            <Select
              size="small"
              value={parseTimeString(timeModalValue).minute}
              onChange={(e) => {
                const parsed = parseTimeString(timeModalValue);
                setTimeModalValue(formatTo24h(parsed.hour, e.target.value, parsed.ampm));
              }}
              sx={{ ...darkField, flex: 1, '& .MuiSelect-select': { color: '#00e5ff !important', fontWeight: 'bold' } }}
              MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
            >
              {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
                <MenuItem key={m} value={m}>{m}</MenuItem>
              ))}
            </Select>
            <Select
              size="small"
              value={parseTimeString(timeModalValue).ampm}
              onChange={(e) => {
                const parsed = parseTimeString(timeModalValue);
                setTimeModalValue(formatTo24h(parsed.hour, parsed.minute, e.target.value));
              }}
              sx={{ ...darkField, flex: 1, '& .MuiSelect-select': { color: '#00e5ff !important', fontWeight: 'bold' } }}
              MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff' } } }}
            >
              <MenuItem value="AM">AM</MenuItem>
              <MenuItem value="PM">PM</MenuItem>
            </Select>
          </Box>

          <Button
            size="small"
            onClick={() => setTimeModalValue(dayjs().format("HH:mm:ss"))}
            sx={{ color: '#00e5ff', fontSize: '11px', textTransform: 'none', mb: 2.5, textDecoration: 'underline', p: 0 }}
          >
            Use Current Time ({dayjs().format("hh:mm A")})
          </Button>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth onClick={() => setTimeModalOpen(false)} sx={popBtn('#6b7f8c', { color: '#fff', border: '1px solid #576478', textTransform: 'none' })}>
              Cancel
            </Button>
            <Button
              fullWidth
              onClick={handleSaveCheckinTime}
              disabled={timeUpdating}
              variant="contained"
              sx={popBtn('#00be0d', { bgcolor: '#ad1457', textTransform: 'none', '&:hover': { bgcolor: '#880e4f' } })}
            >
              {timeUpdating ? "Updating..." : "Update Time"}
            </Button>
          </Box>
        </Box>
      </Modal>
    </Box>
  );
}
