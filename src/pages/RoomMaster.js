import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Modal,
  Backdrop,
  Menu,
  MenuItem,
  Button,
  Paper,
  Grid,
  Divider,
  Tooltip
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import { getImageUrl as fetchImageUrl } from "../utils/getImageUrl";
import dayjs from "dayjs";
import ReservationForm from "./ReservationForm";
import BookingDetailsSidebar from "./BookingDetailsSidebar";
import PendingActionsModal from "../components/PendingActionsModal";
import DaySlotsDialog from "../components/common/DaySlotsDialog";
import { useConfirm } from "../components/common/ConfirmDialog";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import repeatGuestIcon from "../assets/repeat_guest_icon.png";

const api = new API();

const STATUS_COLORS = {
  VACANT: "green",
  OCCUPIED: "red",
  RESERVED: "#00aaff",
  MAINTENANCE: "#9DCF03",
  MAINTAINANCE: "#9DCF03",
  "OUT OF ORDER": "magenta",
  "NOTREADY": "brown",
  "NOT READY": "brown",
  "RESERVED ROOM": "#00aaff",
  "CHECKINAC": "red",
  "CHECK IN AC": "red",
  "CHECK IN NON AC": "red",
  "AVAILABLE": "#00ff00",
  "AVAILABLE ROOM": "#00ff00",
  "VACANT": "green",
  "BLOCK": "#252525",
  "ROOM RESERVED": "#00aaff",
  "IN PROGRESS AVAILABLE": "#9DCF03",
  "IN PROGRESS NOT READY": "#b22222"
};

const BAR_COLORS = {
  "RESERVED": "#00aaff",
  "RESERVED ROOM": "#00aaff",
  "ROOM RESERVED": "#00aaff",
  "OCCUPIED": "red",
  "CHECKINAC": "red",
  "CHECK IN AC": "red",
  "CHECK IN NON AC": "red",
  "AVAILABLE": "transparent",
  "NOTREADY": "transparent",
  "MAINTENANCE": "#9DCF03",
  "MAINTAINANCE": "#9DCF03",
  "ROOM SHIFT": "#146A8F",
  "CHECKED-OUT": "#808080",
  "CHECKEDIN": "red",
  "BLOCK": "#252525",
  "IN PROGRESS AVAILABLE": "#9DCF03",
  "IN PROGRESS NOT READY": "#b22222"
};

const EXCLUDED_STATUSES = ["VACANT", "AVAILABLE", "AVAILABLE ROOM"];
const MAINTENANCE_STATUSES = ["MAINTENANCE", "MAINTAINANCE"];
const SHIFT_STATUSES = ["ROOM SHIFT", "ROOMSHIFT"];
const BLOCK_STATUSES = ["BLOCK"];

const parseCheckoutDateTime = (dateVal, timeVal) => {
  if (!dateVal) return null;
  const dStr = dayjs(dateVal).format("YYYY-MM-DD");
  let tStr = String(timeVal || "11:00:00").trim();

  if (/am|pm/i.test(tStr)) {
    const parsed = dayjs(`${dStr} ${tStr}`, [
      "YYYY-MM-DD hh:mm:ss A",
      "YYYY-MM-DD hh:mm A",
      "YYYY-MM-DD h:mm A",
      "YYYY-MM-DD h:mm:ss A"
    ]);
    if (parsed.isValid()) return parsed;
  }

  if (/^\d{1,2}:\d{2}$/.test(tStr)) {
    tStr = `${tStr}:00`;
  }

  const parsed = dayjs(`${dStr} ${tStr}`);
  if (parsed.isValid()) return parsed;

  return dayjs(`${dStr} 11:00:00`);
};

// a DAY USE or hourly (2 / 3 / 6 HOURS) stay
const isShortStaySlot = (slot) => {
  if (!slot) return false;
  const type = slot.check_in_details?.room_type || slot.reservation_details?.room_type || slot.room_type;
  return /DAY\s*USE|\d\s*(HOUR|HR)/i.test(String(type || ""));
};

// "12-3" / "12:30-3:30" from a stay's check in and check out times (12-hour clock)
const shortTime = (t) => {
  if (!t) return "";
  const d = dayjs(`2000-01-01 ${String(t).slice(0, 8)}`);
  if (!d.isValid()) return "";
  return d.minute() ? d.format("h:mmA") : d.format("hA");
};
const stayTimeRange = (slot) => {
  if (!slot) return "";
  const inRaw = slot.check_in_details?.check_in_time || slot.reservation_details?.check_in_time || slot.check_in_time;
  const inT = shortTime(inRaw);
  // no check out time saved: a 3 HOURS stay ends 3 hours after check in
  const outRaw = slot.check_in_details?.check_out_time || slot.reservation_details?.check_out_time || slot.check_out_time
    || (inRaw ? dayjs(`2000-01-01 ${String(inRaw).slice(0, 8)}`).add(3, "hour").format("HH:mm:ss") : "");
  const outT = shortTime(outRaw);
  return inT && outT ? `${inT} - ${outT}` : "";
};

const isCheckoutBlinking = (slot, nowObj, minsThreshold = 30) => {
  if (!slot || !nowObj) return false;

  const statusUpper = (slot.status || "").toUpperCase();
  const resStatusUpper = (slot.reservation_details?.status || "").toUpperCase();
  const checkinStatusUpper = (slot.check_in_details?.status || "").toUpperCase();

  const isCheckedOut = statusUpper === "CHECKED-OUT" || 
                       resStatusUpper === "CHECKED-OUT" || 
                       checkinStatusUpper.includes("CHECKED-OUT");
  if (isCheckedOut) return false;

  const isCheckedIn = slot.reservation_details?.status === "Checked-In" ||
                      checkinStatusUpper.includes("CHECK") ||
                      ["CHECKIN", "OCCUPIED", "INAC", "CHECK IN", "CHECKEDIN", "CHECKED-IN"].some(s => statusUpper.includes(s));
  if (!isCheckedIn) return false;

  const cOutDate = slot.check_in_details?.check_out_date ||
                   slot.check_in_details?.original_check_out_date ||
                   slot.original_check_out_date ||
                   slot.reservation_details?.original_check_out_date ||
                   slot.reservation_details?.check_out_date ||
                   slot.check_out_date ||
                   slot.end_date ||
                   slot.date_to;

  const cOutTime = slot.check_in_details?.check_out_time ||
                   slot.reservation_details?.check_out_time ||
                   slot.check_out_time ||
                   "11:00:00";

  const checkoutDateTime = parseCheckoutDateTime(cOutDate, cOutTime);
  if (!checkoutDateTime) return false;

  const blinkStart = checkoutDateTime.subtract(minsThreshold, "minute");

  return nowObj.isAfter(blinkStart) || nowObj.isSame(blinkStart);
};

export default function RoomMaster() {
  const navigate = useNavigate();
  const [confirmPopup, askConfirm] = useConfirm();
  // day header clock button: free rooms of that date by 3 / 6 HOURS start time
  const [slotsDate, setSlotsDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calendarData, setCalendarData] = useState(null);
  const [todayRoomData, setTodayRoomData] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [currentDate, setCurrentDate] = useState(dayjs().subtract(1, 'day').format("YYYY-MM-DD"));

  const [isReservationOpen, setIsReservationOpen] = useState(false);
  const [selectedResData, setSelectedResData] = useState(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarResId, setSidebarResId] = useState(null);

  const [roomAnchor, setRoomAnchor] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);
  const [lastCheckoutData, setLastCheckoutData] = useState(null);
  const [isRollbackFormOpen, setIsRollbackFormOpen] = useState(false);
  const [isPendingActionsOpen, setIsPendingActionsOpen] = useState(false);
  const [pendingHasItems, setPendingHasItems] = useState(false);
  const getUserRole = () => {
    let r = (localStorage.getItem("role") || "").toLowerCase();
    if (!r) {
      try {
        const u = JSON.parse(localStorage.getItem("user") || "{}");
        r = (u.role || u.user_type || "").toLowerCase();
      } catch (e) {}
    }
    return r;
  };
  const userRole = getUserRole();
  const isAdmin = userRole === "admin" || userRole === "superadmin";

  const [now, setNow] = useState(dayjs());
  const [blinkingMinutes, setBlinkingMinutes] = useState(30);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(dayjs());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    api.get("api/hourly-checkout-blinking-times").then(res => {
      const data = res?.data?.data || res?.data || [];
      const activeSetting = Array.isArray(data) ? data.find(item => item.is_active) : null;
      if (activeSetting && activeSetting.blinking_minutes) {
        setBlinkingMinutes(Number(activeSetting.blinking_minutes));
      }
    }).catch(() => {});
  }, []);


  const scrollRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/room-masters/calendar?date=${currentDate}`);
      setCalendarData(res?.data || res);
    } catch (error) {
      console.error("Failed to fetch calendar", error);
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  const fetchTodayRoomData = async () => {
    try {
      const today = dayjs().format("YYYY-MM-DD");
      const pastDate = dayjs().subtract(7, 'day').format("YYYY-MM-DD");
      
      const [todayRes, pastRes] = await Promise.all([
        api.get(`api/room-masters/calendar?date=${today}`),
        api.get(`api/room-masters/calendar?date=${pastDate}`)
      ]);

      const todayDataArr = todayRes?.data?.data || todayRes?.data || [];
      const pastDataArr = pastRes?.data?.data || pastRes?.data || [];

      const mergedRooms = todayDataArr.map(todayRoom => {
        const pastRoom = pastDataArr.find(p => String(p.room_number) === String(todayRoom.room_number));
        if (pastRoom && pastRoom.calendar) {
          const combinedCal = [...pastRoom.calendar];
          (todayRoom.calendar || []).forEach(dayObj => {
            if (!combinedCal.some(c => dayjs(c.date).isSame(dayjs(dayObj.date), 'day'))) {
              combinedCal.push(dayObj);
            }
          });
          return { ...todayRoom, calendar: combinedCal };
        }
        return todayRoom;
      });

      setTodayRoomData(mergedRooms);
    } catch (e) {
      console.error("Failed to fetch today's room data", e);
    }
  };

  const fetchStatusIcons = async () => {
    try {
      const res = await api.get("api/room-status-icons");
      const data = res?.data?.data || res?.data || [];
      const map = {};
      data.forEach(item => {
        if (item.name) map[item.name.toUpperCase()] = item;
      });
      setStatusMap(map);
    } catch (e) { }
  };

  useEffect(() => {
    fetchCalendar();
    fetchStatusIcons();
    fetchTodayRoomData();

    // Auto-open pending actions for regular users at/after 3:00 PM
    const checkPendingActions = async () => {
      try {
        const res = await api.get(`api/reports/pending-actions`);
        const data = res.data || res;
        const hasItems =
          (data.pending_checkins && data.pending_checkins.length > 0) ||
          (data.pending_checkouts && data.pending_checkouts.length > 0);
        setPendingHasItems(hasItems);

        const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const isAfter3PM = nowIST.getHours() >= 15;

        const currentRole = (localStorage.getItem("role") || "").toLowerCase();
        const isCurrentUserAdmin = currentRole === "admin" || currentRole === "superadmin";

        if (hasItems && isAfter3PM && !isCurrentUserAdmin) {
          setIsPendingActionsOpen(true);
        }
      } catch (e) {
        console.error("Error checking pending actions", e);
      }
    };
    checkPendingActions();
    const interval = setInterval(checkPendingActions, 30000);
    return () => clearInterval(interval);
  }, [fetchCalendar]);

  useEffect(() => {
    const handleDateEvent = (e) => {
      const type = e.detail;
      setCurrentDate(prev => {
        if (type === 'today') return dayjs().subtract(1, 'day').format("YYYY-MM-DD");
        if (type === 'prev') return dayjs(prev).subtract(7, 'day').format("YYYY-MM-DD");
        if (type === 'next') return dayjs(prev).add(7, 'day').format("YYYY-MM-DD");
        if (type && dayjs(type).isValid()) return dayjs(type).subtract(1, "day").format("YYYY-MM-DD");
        return prev;
      });
      // Reset scroll to left when date changes
      if (scrollRef.current) {
        scrollRef.current.scrollLeft = 0;
      }
    };
    window.addEventListener('dashboard-date-change', handleDateEvent);
    const handleOpenPending = () => setIsPendingActionsOpen(true);
    window.addEventListener('open-pending-actions', handleOpenPending);
    return () => {
      window.removeEventListener('dashboard-date-change', handleDateEvent);
      window.removeEventListener('open-pending-actions', handleOpenPending);
    };
  }, []);

  useEffect(() => {
    if (calendarData && calendarData.data) {
      const existingRooms = calendarData.data.map(r => r.room_number?.toString());
      const missingRooms = ["304", "305", "306"].filter(num => !existingRooms.includes(num));
      if (missingRooms.length > 0) {
        const createMissing = async () => {
          for (const num of missingRooms) {
            try {
              await api.post("api/rooms", { room_number: num }, true);
              console.log(`Auto-created Room ${num}`);
            } catch (err) {
              console.error(`Failed to auto-create Room ${num}`, err);
            }
          }
          fetchCalendar();
          fetchTodayRoomData();
        };
        createMissing();
      }
    }
  }, [calendarData, fetchCalendar]);

  const getDayDetails = (dayRaw, room = null) => {
    if (!dayRaw) return { status: "", guest_name: "", reservation_id: null, check_out_date: null, isReserved: false, isMaintenance: false, isShift: false, room_number: room?.room_number, room_id: room?.id || room?.room_id };

    // A checked-in guest who was SHIFTED out of this room today: their slot here ends at the shift time
    // (before now) while their stay goes on after today. That guest is no longer in this room.
    // Shifted on the check-out day itself: known by the shift saved for this date at the slot's end time.
    const isToday = dayRaw.date && dayjs(dayRaw.date).isSame(dayjs(), 'day');
    const nowHms = dayjs().format("HH:mm:ss");
    const shiftedAway = (s) => isToday &&
      s.reservation_details?.status === "Checked-In" &&
      s.end_time && s.end_time !== "23:59:59" && s.end_time < nowHms &&
      ((s.reservation_details?.check_out_date &&
        dayjs(s.reservation_details.check_out_date).isAfter(dayjs(), 'day')) ||
        (s.check_in_details?.shift_details || []).some(sd =>
          sd.shift_date && dayjs(sd.shift_date).isSame(dayjs(), 'day') &&
          String(sd.shift_time || "").slice(0, 5) === s.end_time.slice(0, 5)));

    const activeSlots = dayRaw.slots?.filter(s =>
      s.status &&
      !EXCLUDED_STATUSES.includes(s.status.toUpperCase()) &&
      !s.status.toUpperCase().includes("AVAILABLE") &&
      !shiftedAway(s)
    ) || [];

    let reservedSlot = activeSlots.find(s => SHIFT_STATUSES.includes(s.status.toUpperCase()));
    if (!reservedSlot) reservedSlot = activeSlots.find(s => MAINTENANCE_STATUSES.includes(s.status.toUpperCase()));
    if (!reservedSlot) reservedSlot = activeSlots.find(s => BLOCK_STATUSES.includes(s.status.toUpperCase()));
    if (!reservedSlot) reservedSlot = activeSlots.find(s => s.status.toUpperCase().includes("IN PROGRESS"));
    if (!reservedSlot) {
      reservedSlot = activeSlots.find(s => s.reservation_details?.status === "Checked-In") ||
        activeSlots.find(s => BLOCK_STATUSES.includes(s.status.toUpperCase())) ||
        activeSlots.find(s => MAINTENANCE_STATUSES.includes(s.status.toUpperCase())) ||
        activeSlots.find(s => (s.status || "").toUpperCase().includes("NOT READY") || (s.status || "").toUpperCase().includes("NOTREADY")) ||
        activeSlots.find(s => SHIFT_STATUSES.includes(s.status.toUpperCase())) ||
        activeSlots.find(s =>
          s.reservation_details?.status !== "Checked-Out" &&
          (!s.end_time || s.end_time > "12:00:00" || s.start_time > "11:00:00")
        );
    }
    if (!reservedSlot && activeSlots.length > 0) reservedSlot = activeSlots[0];

    if (reservedSlot) {
      const isCheckedOut = reservedSlot.reservation_details?.status === "Checked-Out";
      const upperStatus = isCheckedOut ? "CHECKED-OUT" : reservedSlot.status.toUpperCase();
      const isMaint = MAINTENANCE_STATUSES.includes(upperStatus) || upperStatus.includes("IN PROGRESS");
      const isShift = SHIFT_STATUSES.includes(upperStatus);
      const isBlock = BLOCK_STATUSES.includes(upperStatus);

      let resId = (
        reservedSlot.check_in_id ||
        reservedSlot.reservation_id ||
        reservedSlot.booking_id ||
        reservedSlot.reservation_details?.id ||
        (isBlock ? "BLOCK" : null)
      );

      let guest = reservedSlot.guest_name || reservedSlot.reservation_details?.guest_name || dayRaw.guest_name || "";
      let originalGuest = "";

      const isMessage = (guest || "").toString().toUpperCase().includes("SHIFT") ||
        (guest || "").toString().toUpperCase().includes("MOVE") ||
        (guest || "").toString().toUpperCase().includes("MAINTEN");

      const guestSlot = dayRaw.slots?.find(s =>
        s.guest_name &&
        !s.guest_name.toUpperCase().includes("SHIFT") &&
        !s.guest_name.toUpperCase().includes("MOVE") &&
        !s.guest_name.toUpperCase().includes("MAINTEN")
      );

      if (guestSlot) originalGuest = guestSlot.guest_name;
      else if (reservedSlot.reservation_details?.guest_name) originalGuest = reservedSlot.reservation_details.guest_name;

      if (originalGuest && isMessage) guest = `${originalGuest} (${guest})`;
      else if (!guest && originalGuest) guest = originalGuest;

      const isActuallyCheckin = ["CHECKIN", "OCCUPIED", "INAC"].some(s => upperStatus.includes(s));
      const cId = reservedSlot.check_in_id || reservedSlot.reservation_details?.check_in_id || "";
      const rId = reservedSlot.reservation_id || reservedSlot.reservation_details?.id || "";

      return {
        ...dayRaw,
        status: upperStatus,
        guest_name: guest,
        company_name: reservedSlot.reservation_details?.company_name || dayRaw.company_name || "",
        food_plan: reservedSlot.reservation_details?.food_plan || dayRaw.food_plan || "",
        id: resId || dayRaw.id,
        reservation_id: rId,
        check_in_id: cId,
        check_out_date: (reservedSlot.check_in_details?.check_out_date || reservedSlot.reservation_details?.check_out_date || dayRaw.check_out_date),
        check_in_date: (reservedSlot.check_in_details?.check_in_date || reservedSlot.reservation_details?.check_in_date || dayRaw.check_in_date),
        original_check_in_date: (reservedSlot.original_check_in_date || reservedSlot.reservation_details?.original_check_in_date || reservedSlot.check_in_details?.original_check_in_date),
        original_check_out_date: (reservedSlot.original_check_out_date || reservedSlot.reservation_details?.original_check_out_date || reservedSlot.check_in_details?.original_check_out_date),
        balance: parseFloat(reservedSlot.financials?.balance || reservedSlot.check_in_details?.balance_amt || reservedSlot.reservation_details?.balance_amt || 0),
        isReserved: true,
        isActuallyCheckin,
        isMaintenance: isMaint,
        isShift: isShift,
        primarySlot: reservedSlot,
        room_type: reservedSlot.reservation_details?.room_type || dayRaw.room_type || "",
        status_icon: reservedSlot.status_icon,
        room_number: room?.room_number || dayRaw.room_number,
        room_id: room?.id || room?.room_id || dayRaw.room_id
      };
    }

    const topStatus = dayRaw.status || "";
    const upperTopStatus = topStatus.toUpperCase();
    const isTopMaint = MAINTENANCE_STATUSES.includes(upperTopStatus) || upperTopStatus.includes("IN PROGRESS");
    const isTopShift = SHIFT_STATUSES.includes(upperTopStatus);
    const isTopBlock = BLOCK_STATUSES.includes(upperTopStatus);
    const isActuallyCheckin = ["CHECKIN", "OCCUPIED", "INAC"].some(s => upperTopStatus.includes(s));

    let topResId = dayRaw.reservation_id || dayRaw.booking_id || dayRaw.id;
    if (!topResId) {
      if (isTopMaint) topResId = "MAINTENANCE";
      else if (isTopShift) topResId = "ROOM_SHIFT";
      else if (isTopBlock) topResId = "BLOCK";
    }

    return {
      ...dayRaw,
      status: topStatus,
      guest_name: dayRaw.guest_name || "",
      company_name: dayRaw.reservation_details?.company_name || dayRaw.company_name || "",
      food_plan: dayRaw.reservation_details?.food_plan || dayRaw.food_plan || "",
      reservation_id: topResId,
      balance: parseFloat(dayRaw.financials?.balance || dayRaw.check_in_details?.balance_amt || dayRaw.reservation_details?.balance_amt || 0),
      isReserved: topStatus && !EXCLUDED_STATUSES.includes(upperTopStatus) && !upperTopStatus.includes("AVAILABLE"),
      isActuallyCheckin,
      isMaintenance: isTopMaint,
      isShift: isTopShift,
      room_type: dayRaw.reservation_details?.room_type || dayRaw.room_type || "",
      room_number: room?.room_number || dayRaw.room_number,
      room_id: room?.id || room?.room_id || dayRaw.room_id
    };
  };

  const handleMouseDownDrag = (e) => {
    if (!e.shiftKey) return;
    setIsDragging(true);
    setDragStart({
      x: e.pageX,
      y: e.pageY,
      scrollLeft: scrollRef.current.scrollLeft,
      scrollTop: scrollRef.current.scrollTop
    });
    scrollRef.current.style.cursor = 'grabbing';
    e.preventDefault();
  };

  const handleMouseMoveDrag = (e) => {
    if (!isDragging) return;
    const dx = e.pageX - dragStart.x;
    const dy = e.pageY - dragStart.y;
    scrollRef.current.scrollLeft = dragStart.scrollLeft - dx;
    scrollRef.current.scrollTop = dragStart.scrollTop - dy;
  };

  const handleMouseUpDrag = () => {
    setIsDragging(false);
    if (scrollRef.current) scrollRef.current.style.cursor = 'default';
  };

  const findActiveCheckinFromCalendar = (roomData) => {
    const calendar = roomData?.calendar || [];
    const thisRoomNum = String(roomData?.room_number || "");

    for (let i = calendar.length - 1; i >= 0; i--) {
      const dayEntry = calendar[i];
      const slots = dayEntry?.slots || [];
      for (const slot of slots) {
        const slotStatus = (slot.status || "").toUpperCase();
        const resStatus = (slot.reservation_details?.status || "").toUpperCase();
        const isCheckinSlot = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => slotStatus.includes(s));
        const isNotCheckedOut = resStatus !== "CHECKED-OUT" && !slotStatus.includes("CHECKED-OUT");
        if (isCheckinSlot && isNotCheckedOut) {
          // Check if guest shifted out of this room
          const currentAssignedRoom = String(slot.check_in_details?.room_number || slot.reservation_details?.room_number || slot.room_number || "");
          const isShiftedToAnotherRoom = currentAssignedRoom && currentAssignedRoom !== thisRoomNum;

          const shiftDetailsArr = slot.check_in_details?.shift_details || slot.shift_details;
          const isShiftedOut = Array.isArray(shiftDetailsArr) && shiftDetailsArr.some(sd => {
            const fromRoom = String(sd.from_room || "");
            const msg = (sd.message || "").toUpperCase();
            return fromRoom === thisRoomNum || msg.includes(`FROM ${thisRoomNum} `) || msg.includes(`FROM ${thisRoomNum} TO`);
          });

          if (isShiftedToAnotherRoom || isShiftedOut || slotStatus.includes("SHIFT")) {
            continue; // Skip checkin slots that shifted out of this room
          }

          return getDayDetails({ ...dayEntry, slots: [slot] });
        }
      }
    }
    return null;
  };

  // Room box (AC colour, company, plan, balance): ONLY the guest who is in the room now.
  // Checked-out and shifted-out guests are skipped on every day, also where an older day still says check-in.
  const findPresentGuest = (roomData) => {
    const roomNum = String(roomData?.room_number || "");
    const up = (v) => String(v || "").toUpperCase();
    const isOut = (v) => /CHECK(ED)?[\s-]*OUT/.test(up(v)) && !up(v).includes("PARTIAL");
    const stayId = (sl) => String(sl.check_in_id || sl.check_in_details?.id || sl.reservation_details?.check_in_id || "");
    const gone = new Set();
    const daysBack = (roomData?.calendar || [])
      .filter((c) => c?.date && !dayjs(c.date).isAfter(dayjs(), "day"))
      .sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf());
    for (const dayEntry of daysBack) {
      // the latest arrival of the day first
      const slots = [...(dayEntry.slots || [])].sort((a, b) => String(b.start_time || "").localeCompare(String(a.start_time || "")));
      const present = [];
      for (const slot of slots) {
        const id = stayId(slot);
        const shifts = slot.check_in_details?.shift_details || slot.shift_details;
        const nowRoom = String(slot.check_in_details?.room_number || "").split(",").map((x) => x.trim()).filter(Boolean);
        const left = [slot.status, slot.reservation_details?.status, slot.check_in_details?.status].some(isOut)
          || (nowRoom.length > 0 && !nowRoom.includes(roomNum))
          || (nowRoom.length === 0 && Array.isArray(shifts) && shifts.some((sd) => String(sd.from_room || "") === roomNum));
        if (left) { if (id) gone.add(id); continue; }
        if (["CHECKIN", "CHECK IN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN"].some((x) => up(slot.status).includes(x))) present.push(slot);
      }
      for (const slot of present) {
        const id = stayId(slot);
        if (id && gone.has(id)) continue;
        // day level fields may belong to another guest: used only when nobody else has a slot on that day
        const alone = slots.every((o) => o === slot || (id && stayId(o) === id) || !(o.guest_name || o.reservation_details));
        const guest = getDayDetails({ ...(alone ? dayEntry : { date: dayEntry.date, status: slot.status }), slots: [slot] });
        if (guest.primarySlot) return guest;
        if (id) gone.add(id); // shifted out of this room today
      }
    }
    return null;
  };

  const handleRoomClick = async (event, room) => {
    if (event.shiftKey) return;
    setRoomAnchor(event.currentTarget);
    const todayRoom = todayRoomData.length > 0 ? (todayRoomData.find(r => r.room_number === room.room_number) || room) : room;
    const todayDataRaw = todayRoom.calendar.find(c => dayjs(c.date).isSame(dayjs(), 'day')) || room.calendar[0] || {};
    let todayData = getDayDetails(todayDataRaw);
    
    // Check if todayData has an active check-in status
    const todayStatus = (todayData.status || "").toUpperCase();
    const isTodayActiveCheckin = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => todayStatus.includes(s)) && todayStatus !== "CHECKED-OUT";
    
    // If today doesn't show active check-in, look in old calendar days
    let hasActiveCheckinFromOldDates = false;
    let oldActiveCheckinData = null;
    if (!isTodayActiveCheckin) {
      oldActiveCheckinData = findActiveCheckinFromCalendar(todayRoom);
      if (oldActiveCheckinData) {
        hasActiveCheckinFromOldDates = true;
        // Use the old active check-in data for menu actions
        todayData = { ...todayData, ...oldActiveCheckinData, status: oldActiveCheckinData.status };
      }
    }
    setActiveRoom({ ...room, todayData, hasActiveCheckinFromOldDates, oldActiveCheckinData });

    const roomId = room.id || room.room_id || room.room_master_id;
    try {
      const res = await api.get(`api/check-ins/last-checkout/${roomId}`, null, true);
      setLastCheckoutData(res?.data || null);
    } catch (e) {
      setLastCheckoutData(null);
    }
  };

  const handleStatusResetClose = () => {
    setRoomAnchor(null);
    setActiveRoom(null);
  };

  const handleCheckinClick = async () => {
    if (!activeRoom) return;
    const roomNum = activeRoom.room_number;
    const roomId = activeRoom.id || activeRoom.room_id || activeRoom.room_master_id;

    handleStatusResetClose();
    navigate("/checkin-form", { state: { room_number: roomNum, room_id: roomId } });
  };

  const handleConfirmRollback = async () => {
    if (!lastCheckoutData || !lastCheckoutData.id) return;
    try {
      await api.post(`api/check-ins/${lastCheckoutData.id}/rollback-extend`);
      toast.success("Rollback successful! Dashboard updated.");
      setIsRollbackFormOpen(false);
      setLastCheckoutData(null);
      fetchCalendar();
      fetchTodayRoomData();
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to rollback checkout");
    }
  };

  const handleRemoveCheckin = async () => {
    if (!activeRoom || !activeRoom.todayData) return;
    const checkinId = activeRoom.todayData.id || activeRoom.todayData.reservation_id;
    if (!checkinId) { toast.error("No active check-in found to remove"); return; }
    const confirm = await askConfirm(`Are you sure you want to REMOVE Check-In for Room ${activeRoom.room_number}?`, { title: "Remove Check-In" });
    if (!confirm) return;
    handleStatusResetClose();
    try {
      await api.delete(`api/check-ins/${checkinId}`);
      toast.success("Check-In removed successfully");
      fetchCalendar();
      fetchTodayRoomData();
    } catch (e) { toast.error(e.response?.data?.message || "Failed to remove Check-In"); }
  };

  const handleMakeAvailable = async () => {
    if (!activeRoom) return;
    const roomNum = activeRoom.room_number;
    const roomId = activeRoom.id || activeRoom.room_id || activeRoom.room_master_id;
    handleStatusResetClose();
    try {
      await api.post("api/room-masters", { room_id: roomId, room_number: roomNum, status: "AVAILABLE", date: "all" });
      toast.success(`Room ${roomNum} status reset to AVAILABLE`);
      fetchCalendar();
      fetchTodayRoomData();
    } catch (e) { toast.error(`Error resetting room ${roomNum}`); }
  };

  const handleMakeNotReady = async () => {
    if (!activeRoom) return;
    const roomNum = activeRoom.room_number;
    const roomId = activeRoom.id || activeRoom.room_id || activeRoom.room_master_id;
    handleStatusResetClose();
    try {
      await api.post("api/room-masters", { room_id: roomId, room_number: roomNum, status: "NOTREADY", date: "all" });
      toast.success(`Room ${roomNum} status set to NOT READY`);
      fetchCalendar();
      fetchTodayRoomData();
    } catch (e) { toast.error(`Error updating room ${roomNum}`); }
  };

  const handleMakeBlock = async () => {
    if (!activeRoom) return;
    const roomNum = activeRoom.room_number;
    const roomId = activeRoom.id || activeRoom.room_id || activeRoom.room_master_id;
    handleStatusResetClose();
    try {
      await api.post("api/room-masters", { room_id: roomId, room_number: roomNum, status: "BLOCK", date: "all" });
      toast.success(`Room ${roomNum} status set to BLOCK`);
      fetchCalendar();
      fetchTodayRoomData();
    } catch (e) { toast.error(`Error blocking room ${roomNum}`); }
  };

  const getBarColor = (s) => {
    if (!s) return "transparent";
    const upperS = s.toString().toUpperCase().trim();
    let masterColor = statusMap[upperS]?.color;
    if (!masterColor) {
      if (upperS === "AVAILABLE" && statusMap["AVAILBLE"]?.color) masterColor = statusMap["AVAILBLE"].color;
      if (upperS === "AVAILBLE" && statusMap["AVAILABLE"]?.color) masterColor = statusMap["AVAILABLE"].color;
      if (upperS === "NOTREADY" && statusMap["NOT READY"]?.color) masterColor = statusMap["NOT READY"].color;
      if (upperS === "NOT READY" && statusMap["NOTREADY"]?.color) masterColor = statusMap["NOTREADY"].color;
      if (upperS === "CHECKED-OUT" && statusMap["CHECKOUT"]?.color) masterColor = statusMap["CHECKOUT"].color;
      if (upperS === "RESERVED" && statusMap["RESERVED ROOM"]?.color) masterColor = statusMap["RESERVED ROOM"].color;
      if (upperS === "RESERVED ROOM" && statusMap["RESERVED"]?.color) masterColor = statusMap["RESERVED"].color;
    }
    if (masterColor) return masterColor;
    return BAR_COLORS[upperS] || BAR_COLORS[upperS.replace(/\s+/g, "")] || "#146A8F";
  };

  const getImageUrl = (path) => fetchImageUrl(path);

  const handleCellClick = (room, day, e, specificSlot = null) => {
    if (e.shiftKey) return;
    const dayDataRaw = room.calendar.find(c => dayjs(c.date).isSame(day, 'day'));

    let dayData;
    if (specificSlot) {
      dayData = getDayDetails({ ...dayDataRaw, slots: [specificSlot] }, room);
      dayData.isReserved = true;
    } else {
      dayData = getDayDetails(dayDataRaw, room);
    }

    if (dayData && dayData.isReserved) {
      const targetResId = dayData.reservation_id || dayData.id;
      setSidebarResId(targetResId);
      setSelectedResData(dayData);
      setIsSidebarOpen(true);
      return;
    }
  };

  const handleNewBooking = () => {
    setSelectedResData(null);
    navigate("/reservation-form");
  };

  if (loading && !calendarData) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', bgcolor: "#111C31" }}>
        <CircularProgress />
      </Box>
    );
  }

  const days = [];
  const startDate = calendarData?.start_date || currentDate;
  for (let i = 0; i < 7; i++) { days.push(dayjs(startDate).add(i, "day")); }

  return (
    <Box sx={{ display: "flex", bgcolor: "#111C31", color: "#fff", p: 0, height: "100%", overflow: "hidden", position: "relative" }}>
      {confirmPopup}
      {loading && calendarData && (
        <Box sx={{
          position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          bgcolor: "rgba(17, 28, 49, 0.6)", zIndex: 9999,
          display: "flex", justifyContent: "center", alignItems: "center",
          backdropFilter: "blur(2px)"
        }}>
          <CircularProgress size={50} sx={{ color: "#4B90FC" }} />
        </Box>
      )}
      <Box
        ref={scrollRef}
        onMouseDown={handleMouseDownDrag}
        onMouseMove={handleMouseMoveDrag}
        onMouseUp={handleMouseUpDrag}
        onMouseLeave={handleMouseUpDrag}
        sx={{
          flex: 1, p: 0, overflowY: "auto", overflowX: { xs: "auto", md: "hidden" }, height: "100%", position: "relative",
          userSelect: isDragging ? 'none' : 'auto',
          '&::-webkit-scrollbar': { width: '8px', height: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
        }}
      >
        <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", minWidth: "1200px", tableLayout: "fixed", borderTop: '1px solid #576478' }}>
          <thead>
            <tr style={{ height: "24px", backgroundColor: "#0E1729" }}>
              <th style={{ width: "170px", borderBottom: "1px solid #576478", borderRight: "1px solid #576478", borderLeft: "1px solid #576478", padding: 0, position: 'sticky', top: 0, left: 0, zIndex: 120, backgroundColor: "#14213d", backgroundImage: "linear-gradient(180deg, #14213d 0%, #233f78 100%)" }}>
                <Button onClick={handleNewBooking} fullWidth sx={{ color: "#7fb4ff", fontSize: "11px", fontWeight: "bold", height: "100%", borderRadius: 0, '&:hover': { bgcolor: 'rgba(75, 144, 252, 0.1)' } }}>
                  NEW BOOKING
                </Button>
              </th>
              {days.map((day, idx) => {
                const isToday = day.isSame(dayjs(), "day");
                const isSelected = day.isSame(dayjs(currentDate).add(1, "day"), "day");
                const label = isSelected ? (isToday ? "TODAY" : day.format("D ddd").toUpperCase()) : day.format("D ddd");
                return (
                  <th key={idx} style={{ borderBottom: "1px solid #576478", borderRight: "1px solid #576478", color: "#fff", fontSize: "12px", backgroundColor: "#14213d", backgroundImage: "linear-gradient(180deg, #14213d 0%, #233f78 100%)", padding: "2px", position: 'sticky', top: 0, zIndex: 110, width: "calc((100% - 160px) / 7)" }}>
                    <Box sx={{ borderBottom: isSelected ? "2px solid #fff" : "none", display: 'inline-block', pb: 0.1, color: "#fff", fontWeight: "bold" }}>
                      {label}
                    </Box>
                    {/* past days: no clock (only today and later can be booked) */}
                    {!day.isBefore(dayjs(), "day") && <Tooltip title="Free rooms by time (3 / 6 hours / day use)" arrow>
                      <Box component="button" type="button" onClick={() => setSlotsDate(day.format("YYYY-MM-DD"))}
                        sx={{
                          ml: 0.75, verticalAlign: 'middle', width: 18, height: 18, p: 0, border: '1px solid #4B90FC', borderRadius: '50%',
                          bgcolor: 'rgba(75,144,252,0.12)', color: '#7fb4ff', cursor: 'pointer', fontSize: '11px', lineHeight: '16px',
                          '&:hover': { bgcolor: '#4B90FC', color: '#fff' },
                        }}>
                        <AccessTimeIcon sx={{ fontSize: '12px', display: 'block', m: 'auto' }} />
                      </Box>
                    </Tooltip>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {(() => {
              const rowHeightPx = 48;

              return (calendarData?.data || []).map((room, rIdx) => {
                const todayStr = dayjs().format("YYYY-MM-DD");
                const todayRoom = todayRoomData.length > 0 ? (todayRoomData.find(r => r.room_number === room.room_number) || room) : room;
                const todayDataRaw = todayRoom.calendar?.find(c => dayjs(c.date).format("YYYY-MM-DD") === todayStr) || {};
                const tomorrowStr = dayjs().add(1, 'day').format("YYYY-MM-DD");
                const tomorrowDataRaw = todayRoom.calendar?.find(c => dayjs(c.date).format("YYYY-MM-DD") === tomorrowStr) || {};
                const todayData = getDayDetails(todayDataRaw);
                
                // Check if there's an active check-in from old dates for this room
                const oldActiveData = findActiveCheckinFromCalendar(todayRoom);
                const todayStatus = (todayData.status || "").toUpperCase();
                const isTodayActive = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => todayStatus.includes(s)) && todayStatus !== "CHECKED-OUT";
                const roomHasActiveOldCheckin = !isTodayActive && !!oldActiveData;
                const presentGuest = isTodayActive || roomHasActiveOldCheckin ? findPresentGuest(todayRoom) : null;
                let currentStatus = (todayData.status || "").toUpperCase().trim();
                // If room has active check-in from old dates, override status to OCCUPIED
                if (roomHasActiveOldCheckin && (currentStatus === "AVAILABLE" || currentStatus === "NOTREADY" || currentStatus === "VACANT" || currentStatus === "")) {
                  currentStatus = "OCCUPIED";
                }
                if (currentStatus.includes("IN PROGRESS")) {
                  // preserve dynamic color
                } else if (currentStatus.includes("NOT READY") || currentStatus.includes("NOTREADY")) {
                  currentStatus = "NOTREADY";
                } else if (currentStatus.includes("AVAILABLE") || currentStatus === "VACANT") {
                  currentStatus = "AVAILABLE";
                }

                const upperCurrentStatus = currentStatus;
                const isPendingReservation = upperCurrentStatus.includes("RESERVED") && !todayData.isMaintenance && !todayData.isShift;
                if (isPendingReservation) {
                  const rawStatus = (todayDataRaw.status || "").toUpperCase();
                  if (rawStatus === "NOTREADY" || rawStatus === "NOT READY" || currentStatus === "NOTREADY") {
                    currentStatus = "NOTREADY";
                  } else {
                    currentStatus = "AVAILABLE";
                  }
                }
                if (currentStatus === "CHECKED-OUT") {
                  const rawStatus = (todayDataRaw.status || "").toUpperCase();
                  if (rawStatus.includes("IN PROGRESS")) {
                    currentStatus = rawStatus;
                  } else if ((tomorrowDataRaw.status || "").toUpperCase().includes("IN PROGRESS")) {
                    currentStatus = tomorrowDataRaw.status.toUpperCase();
                  } else if (rawStatus === "NOTREADY" || rawStatus === "NOT READY" || rawStatus.includes("NOT READY") || rawStatus.includes("NOTREADY")) {
                    currentStatus = "NOTREADY";
                  } else {
                    currentStatus = "AVAILABLE";
                  }
                }

                let iconPath = todayData.status_icon || statusMap[currentStatus.toUpperCase()]?.icon || statusMap[currentStatus.toUpperCase().replace(/\s+/g, "")]?.icon;
                if (!iconPath && currentStatus.includes("IN PROGRESS")) {
                  if (currentStatus.includes("AVAILABLE")) iconPath = statusMap["AVAILABLE"]?.icon || statusMap["AVAILBLE"]?.icon;
                  else if (currentStatus.includes("NOT READY") || currentStatus.includes("NOTREADY")) iconPath = statusMap["NOTREADY"]?.icon || statusMap["NOT READY"]?.icon;
                }
                if (todayData.primarySlot && todayData.primarySlot.reservation_details?.status !== "Checked-Out" && !isPendingReservation) {
                  iconPath = todayData.primarySlot.status_icon || iconPath;
                }

                return (
                  <tr key={rIdx} style={{ height: `${rowHeightPx}px`, maxHeight: `${rowHeightPx}px` }}>
                    <td style={{ width: "160px", borderBottom: "1px solid #576478", borderRight: "1px solid #576478", borderLeft: "1px solid #576478", padding: "0", verticalAlign: "middle", position: 'sticky', left: 0, zIndex: 100, backgroundColor: "#0e1729", height: `${rowHeightPx}px` }}>
                      <Box
                        onClick={(e) => handleRoomClick(e, room)}
                        sx={{
                          display: "flex", position: "absolute", top: '3px', bottom: '3px', left: '3px', right: '3px',
                          cursor: 'pointer', overflow: "hidden", bgcolor: "transparent",
                          border: '1px solid #576478',
                          borderRadius: '0px',
                        }}
                      >
                        <Box sx={{ display: 'flex', height: '100%', width: '100%', alignItems: 'center' }}>
                          {(() => {
                            const status = (currentStatus || "").toUpperCase().trim();
                            let color = statusMap[status]?.color;
                            if (!color) {
                              if (status === "AVAILABLE" && statusMap["AVAILBLE"]?.color) color = statusMap["AVAILBLE"].color;
                              if (status === "AVAILBLE" && statusMap["AVAILABLE"]?.color) color = statusMap["AVAILABLE"].color;
                              if (status === "NOTREADY" && statusMap["NOT READY"]?.color) color = statusMap["NOT READY"].color;
                              if (status === "NOT READY" && statusMap["NOTREADY"]?.color) color = statusMap["NOTREADY"].color;
                              if (status === "CHECKED-OUT" && statusMap["CHECKOUT"]?.color) color = statusMap["CHECKOUT"].color;
                            }
                            if (!color) {
                              const normalized = status.replace(/\s+/g, "");
                              color = statusMap[normalized]?.color || STATUS_COLORS[status] || STATUS_COLORS[normalized] || "transparent";
                            }
                            return (
                              <Box sx={{ display: 'flex', height: '100%', alignItems: 'center' }}>
                                <Box sx={{ width: '6px', height: '100%', background: `linear-gradient(to right, ${color}, transparent)` }} />
                                <Box sx={{ width: '1px', height: '100%', bgcolor: 'transparent' }} />
                                <Box sx={{ width: '2.5px', height: '64%', bgcolor: color, borderRadius: '0px' }} />
                              </Box>
                            );
                          })()}

                          <Box sx={{ width: "36px", height: "100%", display: "flex", justifyContent: "center", alignItems: "center", bgcolor: '#0E1729',
                            // occupied room: AC / NON AC colour from Masters (by the stay's room type), else the usual grey
                            borderRight: `2px solid ${(() => {
                              if (!presentGuest) return "#576478";
                              const p = presentGuest.primarySlot;
                              // the first type that says AC / NON AC decides: the check-in, then the booking
                              const text = [p.check_in_details?.booking_type, p.booking_type, p.reservation_details?.booking_type,
                                presentGuest.booking_type]
                                .map((t) => String(t || "").toUpperCase().replace(/\s+/g, " "))
                                .find((t) => /(^|[^A-Z])(NON[\s-]?)?AC([^A-Z]|$)/.test(t)) || "";
                              // colours come from Masters -> Room Status Icons rows "AC" and "NONAC" (or "NON AC")
                              const icon = (...names) => names.map((n) => statusMap[n]?.color).find(Boolean);
                              if (/(^|[^A-Z])NON[\s-]?AC([^A-Z]|$)/.test(text)) return icon("NONAC", "NON AC", "NON-AC") || "#576478";
                              if (/(^|[^A-Z])AC([^A-Z]|$)/.test(text)) return icon("AC") || "#576478";
                              return "#576478";
                            })()}` }}>
                            <Typography sx={{ fontSize: "14px", fontWeight: "650", color: "#fff" }}>{room.room_number}</Typography>
                          </Box>
                          <Box sx={{ flex: 1, display: "flex", flexDirection: 'column', justifyContent: "center", px: 1, pb: 0.1, gap: 0.5, background: 'linear-gradient(to bottom, #21757A, #0E203F)', height: '100%' }}>
                            {(() => {
                              const displayData = presentGuest;
                              if (!displayData) return null;
                              return (
                                <>
                                  <Typography sx={{ fontSize: "8px", fontWeight: "400", color: "#fff", textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: 1.0 }}>
                                     {displayData.company_name || displayData.room_type || ""}
                                  </Typography>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                      <Typography sx={{ fontSize: "10px", fontWeight: "400", color: "#fff", lineHeight: 1, whiteSpace: "nowrap" }}>
                                        {/* DAY USE / hourly stay: its booked time in place of the plan; an empty plan saved as "--" shows nothing */}
                                        {(() => {
                                          const s = displayData.primarySlot || displayData;
                                          const range = isShortStaySlot(s) ? stayTimeRange(s) : "";
                                          if (range) return <span style={{ color: "#6EFF8D" }}>{range}</span>;
                                          const plan = String(displayData.food_plan || displayData.ep_cp_plan || "").trim();
                                          return /^[-\s]*$/.test(plan) ? "" : plan;
                                        })()}
                                      </Typography>
                                      {(() => {
                                        const rt = (room.room_type || "").toUpperCase();
                                        const label = rt.includes("NON AC") ? "N/A" : (rt.includes("AC") ? "A/C" : "");
                                        if (!label) return null;
                                        return (
                                          <Typography sx={{ fontSize: "8px", fontWeight: "900", color: "#fff", lineHeight: 1, opacity: 0.8 }}>
                                            • {label}
                                          </Typography>
                                        );
                                      })()}
                                    </Box>
                                    {(displayData.balance >= 0.005) && (
                                      <Typography sx={{ fontSize: "11px", fontWeight: "400", color: "#fed33d", lineHeight: 1 }}>₹{displayData.balance.toFixed(2)}</Typography>
                                    )}
                                  </Box>
                                </>
                              );
                            })()}
                          </Box>
                        </Box>
                      </Box>
                    </td>

                    {days.map((day, dIdx) => {
                      const dayDataRaw = room.calendar.find(c => dayjs(c.date).isSame(day, 'day'));
                      let activeSlots = dayDataRaw?.slots?.filter(s =>
                        s.status &&
                        !EXCLUDED_STATUSES.includes(s.status.toUpperCase()) &&
                        !s.status.toUpperCase().includes("AVAILABLE")
                      ) || [];

                      const hasActiveCheckin = activeSlots.some(s =>
                        ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(status =>
                          (s.status || "").toUpperCase().includes(status)
                        ) && s.reservation_details?.status !== "Checked-Out"
                      );

                      const topStatus = (dayDataRaw?.status || "").toUpperCase();
                      const hasAvailableSlot = (dayDataRaw?.slots || []).some(s => (s.status || "").toUpperCase().includes("AVAILABLE"));
                      const isActuallyAvailable = topStatus.includes("AVAILABLE") || hasAvailableSlot;

                      if (hasActiveCheckin) {
                        activeSlots = activeSlots.filter(s =>
                          !MAINTENANCE_STATUSES.includes((s.status || "").toUpperCase()) &&
                          !BLOCK_STATUSES.includes((s.status || "").toUpperCase())
                        );
                      } else if (isActuallyAvailable) {
                        activeSlots = activeSlots.filter(s =>
                          !MAINTENANCE_STATUSES.includes((s.status || "").toUpperCase()) &&
                          !BLOCK_STATUSES.includes((s.status || "").toUpperCase())
                        );
                      }

                      const dayDetails = getDayDetails(dayDataRaw);

                      if (activeSlots.length === 0 && dayDetails.isReserved) {
                        activeSlots = [{ ...dayDetails, isSynthesized: true }];
                      }

                      return (
                        <td key={dIdx} style={{ borderBottom: "1px dashed #576478", borderRight: "1px dashed #576478", position: "relative", cursor: 'default', backgroundColor: "transparent" }}>
                          {(() => {
                            let renderIdx = 0;

                            // Sort: checkouts first, then by start_time
                            const sortedSlots = [...activeSlots].sort((a, b) => {
                              const isAOut = (a.status || "").toUpperCase().includes("CHECKOUT") || (a.reservation_details?.status === "Checked-Out");
                              const isBOut = (b.status || "").toUpperCase().includes("CHECKOUT") || (b.reservation_details?.status === "Checked-Out");
                              if (isAOut && !isBOut) return -1;
                              if (!isAOut && isBOut) return 1;
                              const timeA = a.start_time || a.reservation_details?.check_in_time || "00:00:00";
                              const timeB = b.start_time || b.reservation_details?.check_in_time || "00:00:00";
                              return timeA.localeCompare(timeB);
                            });                            // Suppress bars after SHIFT — but keep a CHECK IN slot that belongs
                            // to the same booking as the shift (i.e. guest shifted INTO this room).
                            const shiftIdx = sortedSlots.findIndex(s => SHIFT_STATUSES.includes((s.status || "").toUpperCase()));
                            const shiftSlot = shiftIdx !== -1 ? sortedSlots[shiftIdx] : null;
                            const shiftCheckInId = shiftSlot?.check_in_id || shiftSlot?.reservation_details?.check_in_id || null;
                            const filteredSlots = shiftIdx !== -1
                              ? sortedSlots.filter((s, i) => {
                                if (i <= shiftIdx) return true;
                                const sStatus = (s.status || "").toUpperCase();
                                // If this slot is the CHECK IN for the shifted guest (same check_in_id),
                                // keep it — the guest is NOW in this room.
                                const sCheckInId = s.check_in_id || s.reservation_details?.check_in_id || null;
                                if (
                                  shiftCheckInId &&
                                  sCheckInId &&
                                  shiftCheckInId === sCheckInId &&
                                  ["CHECKINAC", "CHECK IN AC", "CHECK IN NON AC", "CHECK IN", "CHECKIN", "OCCUPIED"].some(st => sStatus.includes(st))
                                ) return true;
                                // Also keep CHECK IN bars that have shift_details in check_in_details
                                // (destination room bars must never be suppressed)
                                const hasShiftDetails = Array.isArray(s.check_in_details?.shift_details) && s.check_in_details.shift_details.length > 0;
                                if (
                                  hasShiftDetails &&
                                  ["CHECKINAC", "CHECK IN AC", "CHECK IN NON AC", "CHECK IN", "CHECKIN", "OCCUPIED"].some(st => sStatus.includes(st))
                                ) return true;
                                return !["CHECKED-OUT", "OCCUPIED", "CHECKEDIN", "CHECKINAC", "CHECK IN AC", "CHECK IN", "CHECKIN"].includes(sStatus)
                                  && !SHIFT_STATUSES.includes(sStatus);
                              })
                              : sortedSlots;

                            // ── Two stays drawn from the same start point of this cell (e.g. two checked-out
                            // stays of room 305) lie exactly on top of each other, hiding the back bar's name.
                            // These helpers find whether a bar is behind a later one that starts at the same place.
                            const slotStatusOf = (s) => {
                              const co = s.reservation_details?.status === "Checked-Out" || (s.status || "").toUpperCase() === "CHECKED-OUT";
                              return co ? "CHECKED-OUT" : (s.status || "").toUpperCase();
                            };
                            const slotHourly = (s) => {
                              const t = `${s.reservation_details?.room_type || s.room_type || ""} ${s.reservation_details?.booking_type || s.booking_type || ""} ${s.guest_name || s.reservation_details?.guest_name || ""}`.toUpperCase();
                              return ["3 HOURS", "3H", "6 HOURS", "6H", "DAY USE"].some(k => t.includes(k));
                            };
                            // same rule as hasPriorCheckout below: an earlier day-use stay in this cell that has checked out
                            const startsAfterCheckout = (idx) => filteredSlots.slice(0, idx).some(pb => {
                              const pbIn = pb.check_in_details?.check_in_date || pb.reservation_details?.check_in_date || pb.check_in_date;
                              const pbOut = pb.check_in_details?.check_out_date || pb.reservation_details?.check_out_date || pb.check_out_date;
                              const dayUse = pbIn && pbOut && dayjs(pbIn).isSame(dayjs(pbOut), 'day');
                              const actualCO = (pb.status || "").toUpperCase().includes("CHECKED-OUT") || (pb.check_in_details?.status || pb.reservation_details?.status || "").toUpperCase().includes("CHECKED-OUT");
                              return dayUse && (actualCO || (pbOut && dayjs(pbOut).isSame(day, 'day')));
                            });
                            const startsInThisCell = (s) => {
                              const st = slotStatusOf(s);
                              if (st.includes("IN PROGRESS") || st.includes("NOT READY") || st.includes("NOTREADY")) return false;
                              if (BLOCK_STATUSES.includes(st) || MAINTENANCE_STATUSES.includes(st) || SHIFT_STATUSES.includes(st)) return false;
                              const sIn = s.check_in_details?.check_in_date || s.reservation_details?.check_in_date || s.check_in_date || s.start_date || s.date_from;
                              return !!sIn && dayjs(sIn).isSame(day, 'day');
                            };
                            // a full (non-hourly) stay drawn from the left edge of this cell
                            const fullBarFromStart = (s, idx) => startsInThisCell(s) && !slotHourly(s) && !startsAfterCheckout(idx);
                            // a later bar that also covers the left edge: another full stay, or the first hourly bar of
                            // the cell (hourly bars are laid left to right, the first one starts at the left edge)
                            const coversCellStart = (s, idx) => {
                              if (!startsInThisCell(s)) return false;
                              if (slotHourly(s)) return !filteredSlots.slice(0, idx).some(slotHourly);
                              return !startsAfterCheckout(idx);
                            };
                            // e.g. room 305: S SURESH (multiple day, 12:00) under S MANDEEP (6 HOURS, 15:00) on the same day
                            const isBehindSameStartBar = (idx) => {
                              const me = filteredSlots[idx];
                              if (!fullBarFromStart(me, idx)) return false;
                              const myLayer = slotStatusOf(me) === "CHECKED-OUT" ? 0 : 1;
                              return filteredSlots.some((o, j) => j > idx && coversCellStart(o, j)
                                && (slotStatusOf(o) === "CHECKED-OUT" ? 0 : 1) >= myLayer);
                            };

                            return filteredSlots.map((slot, sIdx) => {
                              const isCheckedOut = slot.reservation_details?.status === "Checked-Out" || (slot.status || "").toUpperCase() === "CHECKED-OUT";
                              const isCheckedIn = !isCheckedOut && (slot.reservation_details?.status === "Checked-In" || ["CHECKIN", "OCCUPIED", "INAC", "CHECK IN"].some(s => slot.status.toUpperCase().includes(s)));

                              let status = slot.status.toUpperCase();
                              if (isCheckedOut) status = "CHECKED-OUT";

                              if (status.includes("IN PROGRESS") || ((status.includes("NOT READY") || status.includes("NOTREADY")) && !status.includes("IN PROGRESS"))) return null;

                              const isBlock = BLOCK_STATUSES.includes(status);
                              const isMaint = MAINTENANCE_STATUSES.includes(status);
                              const isShift = SHIFT_STATUSES.includes(status);

                              const getStableId = (s) => {
                                if (!s || !s.status) return null;
                                const sStatus = s.status.toUpperCase();
                                if (BLOCK_STATUSES.includes(sStatus)) return "BLOCK";
                                if (MAINTENANCE_STATUSES.includes(sStatus)) return "MAINTENANCE";
                                if (SHIFT_STATUSES.includes(sStatus)) return "ROOM_SHIFT";
                                return s.check_in_id || s.reservation_id || s.booking_id || s.reservation_details?.id || s.reservation_details?.check_in_id || s.reservation_details?.booking_id || s.guest_name || s.reservation_details?.guest_name || null;
                              };

                              const resId = getStableId(slot);
                              const prevBars = filteredSlots.slice(0, sIdx);

                              // ─── KEY MERGED LOGIC ───────────────────────────────────────────
                              // hasPriorCheckout: true when a previous bar in this same cell
                              // has already checked out OR is a same-day (day-use) booking.
                              // When true, this new bar starts from the RIGHT HALF of this cell.
                              const hasPriorCheckout = prevBars.some(pb => {
                                const pbStatus = (pb.status || "").toUpperCase();
                                const pbIn = pb.check_in_details?.check_in_date || pb.reservation_details?.check_in_date || pb.check_in_date;
                                const pbOut = pb.check_in_details?.check_out_date || pb.reservation_details?.check_out_date || pb.check_out_date;
                                const isDayUse = pbIn && pbOut && dayjs(pbIn).isSame(dayjs(pbOut), 'day');
                                const isActualCO = pbStatus.includes("CHECKED-OUT") || (pb.check_in_details?.status || pb.reservation_details?.status || "").toUpperCase().includes("CHECKED-OUT");
                                // Also treat it as a prior checkout if the previous bar was
                                // a single-night stay whose checkout date matches today (code 1 logic)
                                const isSameOrPriorCheckoutDate = pbOut && dayjs(pbOut).isSame(day, 'day');
                                // Only consider it a prior checkout if it's a day-use/hourly stay
                                // that is actually rendered. Standard multiple-day checkouts 
                                // are hidden on their checkout day.
                                return isDayUse && (isActualCO || isSameOrPriorCheckoutDate);
                              });
                              // ────────────────────────────────────────────────────────────────

                              const sStartDate = slot.check_in_details?.check_in_date || slot.reservation_details?.check_in_date || slot.check_in_date || slot.start_date || slot.date_from;
                              const isGuestIn = ["CHECK", "OCCUP", "IN", "OUT", "SHIFT"].some(s => status.includes(s));
                              const cIn = slot.check_in_details?.check_in_date ||
                                slot.check_in_details?.original_check_in_date ||
                                slot.original_check_in_date ||
                                slot.reservation_details?.original_check_in_date ||
                                slot.reservation_details?.check_in_date ||
                                slot.check_in_date ||
                                slot.start_date ||
                                slot.date_from;
                              const cOut = slot.check_in_details?.check_out_date || slot.check_in_details?.original_check_out_date || slot.original_check_out_date || slot.reservation_details?.original_check_out_date || slot.reservation_details?.check_out_date || slot.check_out_date || slot.end_date || slot.date_to;

                              if (cIn && dayjs(cIn).startOf('day').isAfter(day.startOf('day'))) {
                                return null;
                              }

                              let isStart = false;

                              if (sStartDate && dayjs(sStartDate).isSame(day, 'day')) {
                                isStart = true;
                              } else if (dIdx === 0) {
                                isStart = true;
                              } else {
                                const prevDay = day.subtract(1, 'day');
                                const prevDataRaw = room.calendar.find(c => dayjs(c.date).isSame(prevDay, 'day'));
                                const prevDayDetails = getDayDetails(prevDataRaw);
                                let prevActiveSlots = prevDataRaw?.slots?.filter(s => s.status && !EXCLUDED_STATUSES.includes(s.status.toUpperCase())) || [];
                                if (prevActiveSlots.length === 0 && prevDayDetails.isReserved) {
                                  prevActiveSlots = [{ ...prevDayDetails }];
                                }
                                const prevSlot = prevActiveSlots.find(ps => {
                                  const psId = getStableId(ps);
                                  if (psId !== null && resId !== null && psId === resId) return true;
                                  const g1 = ps.guest_name || ps.reservation_details?.guest_name;
                                  const g2 = slot.guest_name || slot.reservation_details?.guest_name;
                                  return g1 && g2 && g1 === g2;
                                });
                                if (!prevSlot) isStart = true;
                              }

                              // ─── IMPORTANT: if this booking starts today AND there is a
                              // prior checkout on the same cell, always treat it as a start
                              // so the bar renders from the right-half of this cell.
                              if (hasPriorCheckout && sStartDate && dayjs(sStartDate).isSame(day, 'day')) {
                                isStart = true;
                              }

                              if (!isStart) return null;

                              const isRealStart = sStartDate ? dayjs(sStartDate).isSame(day, 'day') : (isStart && dIdx > 0);

                              const currentBarIdx = renderIdx++;
                              let duration = 0;
                              let nights = parseInt(slot.reservation_details?.no_of_nights || slot.no_of_nights || 0);



                              if (cIn && cOut) {
                                const dIn = dayjs(cIn).startOf('day');
                                const dOut = dayjs(cOut).startOf('day');
                                const dateNights = dOut.diff(dIn, 'day');
                                if (dateNights > 0) nights = dateNights;
                              }

                              const isCO = status === "CHECKED-OUT";
                              const roomT = (slot.reservation_details?.room_type || slot.room_type || "").toUpperCase();
                              const bookT = (slot.reservation_details?.booking_type || slot.booking_type || "").toUpperCase();
                              const statusT = (slot.status || "").toUpperCase();
                              const titleT = (slot.guest_name || slot.reservation_details?.guest_name || "").toUpperCase();

                              const is3H = roomT.includes("3 HOURS") || bookT.includes("3 HOURS") || roomT.includes("3H") || bookT.includes("3H") || titleT.includes("3 HOURS") || titleT.includes("3H") || statusT.includes("3 HOURS") || statusT.includes("3H") || roomT.includes("3HRS") || bookT.includes("3HRS") || roomT.includes("3 HR") || bookT.includes("3 HR");
                              const is6H = roomT.includes("6 HOURS") || bookT.includes("6 HOURS") || roomT.includes("6H") || bookT.includes("6H") || titleT.includes("6 HOURS") || titleT.includes("6H") || statusT.includes("6 HOURS") || statusT.includes("6H");
                              const isDayUse = roomT.includes("DAY USE") || bookT.includes("DAY USE") || titleT.includes("DAY USE") || statusT.includes("DAY USE");
                              const isHourly = is3H || is6H || isDayUse;
                              const isMultipleDay = (nights > 0 && !isHourly) || roomT.includes("MULTIPLE") || bookT.includes("MULTIPLE") || !isHourly;

                              // When a new booking starts after a checkout in the same cell,
                              // subtract 0.5 so the bar occupies only the right half of day 1
                              if (hasPriorCheckout) duration -= 0.5;

                              // Guest moved out of THIS room: date of that shift (null when the last shift came into this room).
                              // The shift day belongs to the new room, so the old room's bar ends the day before it
                              // (shifted on the check-in day itself: half a cell, see duration <= 0 below).
                              const thisRoomShifts = (slot.check_in_details?.shift_details || []).filter(sd =>
                                [sd.old_room_number, sd.new_room_number].some(n => String(n || "") === String(room.room_number)));
                              const lastRoomShift = thisRoomShifts[thisRoomShifts.length - 1];
                              const movedOutDate = lastRoomShift?.shift_date && String(lastRoomShift.old_room_number) === String(room.room_number)
                                && !(cIn && dayjs(cIn).isAfter(dayjs(lastRoomShift.shift_date), 'day'))
                                ? dayjs(lastRoomShift.shift_date) : null;

                              let isRealEnd = false;
                              for (let i = 0; i < 14 - dIdx; i++) {
                                const checkDay = day.add(i, "day");
                                const checkDataRaw = room.calendar.find((c) => dayjs(c.date).isSame(checkDay, "day"));
                                const checkDayDetails = getDayDetails(checkDataRaw);
                                let checkActiveSlots = checkDataRaw?.slots?.filter(s => s.status && !EXCLUDED_STATUSES.includes(s.status.toUpperCase())) || [];

                                if (checkActiveSlots.length === 0 && checkDayDetails.isReserved) {
                                  checkActiveSlots = [{ ...checkDayDetails }];
                                }

                                const checkSlot = checkActiveSlots.find(cs => {
                                  const csId = getStableId(cs);
                                  if (csId !== null && resId !== null && csId === resId) return true;
                                  const g1 = cs.guest_name || cs.reservation_details?.guest_name;
                                  const g2 = slot.guest_name || slot.reservation_details?.guest_name;
                                  return g1 && g2 && g1 === g2;
                                });

                                if (movedOutDate && !checkDay.isBefore(movedOutDate, 'day')) {
                                  isRealEnd = true;
                                  break;
                                }

                                const isCheckoutDay = cOut && checkDay.isSame(dayjs(cOut).startOf('day'), 'day');
                                let isActuallyCO = checkSlot && (
                                  (checkSlot.status || "").toUpperCase().includes("CHECKED-OUT") ||
                                  (checkSlot.check_in_details?.status || "").toUpperCase().includes("CHECKED-OUT") ||
                                  (checkSlot.reservation_details?.status || "").toUpperCase().includes("CHECKED-OUT")
                                ) && (
                                    !room.calendar.find(c => dayjs(c.date).isSame(dayjs(checkDay).add(1, 'day'), 'day'))?.slots?.some(s => {
                                      const sId = s.check_in_id || s.reservation_id || s.booking_id || s.reservation_details?.id || s.reservation_details?.check_in_id || s.reservation_details?.booking_id || s.guest_name || s.reservation_details?.guest_name || null;
                                      return sId === resId;
                                    })
                                  );

                                // Prevent breaking early if the guest checked out before their scheduled cOut date
                                if (isActuallyCO && cOut && checkDay.isBefore(dayjs(cOut).startOf('day'), 'day')) {
                                  isActuallyCO = false;
                                }

                                if (isActuallyCO || isCheckoutDay) {
                                  isRealEnd = true;
                                  duration += 1.0;

                                  const isSlotDayUse = !isMultipleDay && cIn && cOut && dayjs(cIn).isSame(dayjs(cOut), 'day');
                                  const isCheckedOutGuest = (slot.status || "").toUpperCase().includes("CHECKED-OUT") ||
                                    (slot.check_in_details?.status || "").toUpperCase().includes("CHECKED-OUT") ||
                                    (slot.reservation_details?.status || "").toUpperCase().includes("CHECKED-OUT");

                                  if (isSlotDayUse) {
                                    // Day-use: only half cell
                                    duration -= 0.5;
                                  } else {
                                    // For all multiple-day stays (and non-hourly same-day checkouts), 
                                    // subtract 1.0 to hide the bar on the checkout date.
                                    duration -= 1.0;
                                  }
                                  break;
                                }

                                if (checkSlot) {
                                  duration++;
                                } else if (cOut && checkDay.isBefore(dayjs(cOut).startOf('day'), 'day')) {
                                  if (checkActiveSlots.length > 0) {
                                    if (checkDataRaw) isRealEnd = true;
                                    break;
                                  }
                                  duration++;
                                } else {
                                  if (checkDataRaw) isRealEnd = true;
                                  break;
                                }
                              }

                              if (duration <= 0) {
                                const isActuallyStartingToday = cIn && dayjs(cIn).isSame(day, 'day');
                                // Guest shifted INTO this room on its checkout day (e.g. after midnight):
                                // the room has no earlier slot to draw the bar on, so show a half bar here.
                                // ...but only when no other guest stayed in this room that day: a third bar in one
                                // cell (e.g. 101 on 10-12: S SURESH, S PAVANA SAI, M PRASANTH) piled the bars up
                                const otherGuestThisDay = filteredSlots.some(s => s !== slot && getStableId(s) !== resId &&
                                  ["CHECK", "OCCUP"].some(w => (s.status || "").toUpperCase().includes(w)) &&
                                  !SHIFT_STATUSES.includes((s.status || "").toUpperCase()));
                                const shiftedInThisDay = !isShift && !otherGuestThisDay && (slot.check_in_details?.shift_details || []).some(sd =>
                                  String(sd.new_room_number || "") === String(room.room_number) &&
                                  sd.shift_date && dayjs(sd.shift_date).isSame(day, 'day')
                                );
                                if (isActuallyStartingToday || shiftedInThisDay) duration = 0.5;
                                else return null;
                              }

                              const isBlockBar = status === "BLOCK" || status === "BLOCK ROOM";
                              const OCCUPIED_STATUSES_JOIN = ["CHECKINAC", "CHECK IN AC", "CHECK IN", "OCCUPIED", "CHECKEDIN", "CHECKED-IN", "ROOM SHIFT", "ROOMSHIFT", "SHIFT"];
                              const isShiftBar = SHIFT_STATUSES.includes(status);
                              const isMaintBar = MAINTENANCE_STATUSES.includes(status) || status === "MAINTENANCE";

                              let displayTitle = isBlockBar ? "BLOCK" : (isMaintBar ? "MAINTENANCE" : (slot.guest_name || slot.reservation_details?.guest_name || (isShiftBar ? "ROOM SHIFT" : "RESERVED")));
                              if (isShiftBar && displayTitle.includes("(")) {
                                displayTitle = displayTitle.split("(")[0].trim();
                              }

                              // Extract the latest shift message from check_in_details.shift_details
                              // Only show shift badge if THIS room is involved in the shift (from or to)
                              const shiftDetailsArr = slot.check_in_details?.shift_details;
                              const relevantShiftDetails = Array.isArray(shiftDetailsArr)
                                ? shiftDetailsArr.filter(sd => {
                                    const isMistake = sd.remarks && String(sd.remarks).toUpperCase().includes("MISTAKE");
                                    if (isMistake) return false;
                                    
                                    const fromRoom = String(sd.from_room || "");
                                    const toRoom = String(sd.to_room || "");
                                    const msg = (sd.message || "").toUpperCase();
                                    const thisRoom = String(room.room_number);
                                    return fromRoom === thisRoom || toRoom === thisRoom || msg.includes(`FROM ${thisRoom} `) || msg.includes(`TO ${thisRoom}`);
                                  })
                                : [];
                              // Mistake Shift (wrong room corrected): text on the corrected room's bar, no shift strip
                              const mistakeShiftArr = slot.check_in_details?.mistake_shift_details;
                              const mistakeShiftMessage = Array.isArray(mistakeShiftArr)
                                ? (mistakeShiftArr.filter(sd => String(sd.new_room_number || "") === String(room.room_number)).pop()?.message || null)
                                : null;
                              const latestShiftMessage = relevantShiftDetails.length > 0
                                ? relevantShiftDetails[relevantShiftDetails.length - 1]?.message || null
                                : mistakeShiftMessage;
                              // Clean displayTitle: remove any embedded "Shifted from X to Y" suffix
                              if (latestShiftMessage && displayTitle.toUpperCase().includes("SHIFT")) {
                                displayTitle = displayTitle.replace(/shifted from\s+\S+\s+to\s+\S+/gi, "").trim();
                              }

                              const sideGap = 6;
                              const internalGap = 6;

                              let widthFactor = 1;
                              if (!isBlockBar && !isShiftBar) {
                                if (is3H) widthFactor = 3;
                                else if (is6H || isDayUse) widthFactor = 2;
                              }

                              const isMulti = (filteredSlots.length > 1 || widthFactor > 1) && !isBlockBar && !isShiftBar && !isMultipleDay;

                              const actualLeftMargin = isRealStart ? sideGap : 0;
                              const actualRightMargin = isRealEnd ? sideGap : 0;

                              // JOIN LOGIC
                              const nextDayObj = room.calendar?.find(c => dayjs(c.date).isSame(day.add(1, 'day'), 'day'));
                              const nextDayHasShift = nextDayObj?.slots?.some(s =>
                                SHIFT_STATUSES.includes((s.status || '').toUpperCase()) ||
                                MAINTENANCE_STATUSES.includes((s.status || '').toUpperCase()) ||
                                BLOCK_STATUSES.includes((s.status || '').toUpperCase())
                              ) || false;

                              const prevDayObj = room.calendar?.find(c => dayjs(c.date).isSame(day.subtract(1, 'day'), 'day'));
                              const prevDayHasOccupied = prevDayObj?.slots?.some(s => OCCUPIED_STATUSES_JOIN.includes((s.status || '').toUpperCase())) || false;

                              const isShiftedOutRoom = Array.isArray(shiftDetailsArr) && shiftDetailsArr.some(sd => {
                                const msg = (sd.message || "").toUpperCase();
                                const fromRoomStr = String(sd.from_room || "");
                                return fromRoomStr === String(room.room_number) || msg.includes(`FROM ${room.room_number} TO`) || msg.includes(`FROM ${room.room_number} `);
                              });

                              const isShiftedInRoom = Array.isArray(shiftDetailsArr) && shiftDetailsArr.some(sd => {
                                const msg = (sd.message || "").toUpperCase();
                                const toRoomStr = String(sd.to_room || "");
                                return toRoomStr === String(room.room_number) || msg.includes(`TO ${room.room_number}`);
                              });

                              // moved to another room: the stay did not end here, so the right end is straight (not rounded)
                              const joinRight = (isRealEnd && !isShiftBar && nextDayHasShift) || !!movedOutDate;
                              const joinLeft = (isRealStart && (isShiftBar || isMaint || isBlock) && prevDayHasOccupied);

                              // Curved design logic (Restore conditional rounding for extended/joined stays)
                              const roundLeftVal = (isRealStart && !joinLeft) ? '20px' : '0';
                              const roundRightVal = (isRealEnd && !joinRight) ? '20px' : '0';
                              const barBorderRadius = `${roundLeftVal} ${roundRightVal} ${roundRightVal} ${roundLeftVal}`;

                              const actualLeftMarginJoin = (joinLeft || !isRealStart) ? 0 : actualLeftMargin;
                              const actualRightMarginJoin = (joinRight || !isRealEnd) ? 0 : actualRightMargin;
                              const internalGapVal = hasPriorCheckout ? 3 : internalGap;

                              const totalAvailableWidth = `calc(${100 * duration}% - ${actualLeftMarginJoin + actualRightMarginJoin}px${isMulti ? ` - ${internalGapVal}px` : ""}${hasPriorCheckout ? " + 4px" : ""})`;

                              let individualWidth = "";
                              let leftPos = "";

                              if (isMulti) {
                                const offsetPercent = prevBars.reduce((sum, s) => {
                                  const sRT = (s.reservation_details?.room_type || s.room_type || "").toUpperCase();
                                  const sBT = (s.reservation_details?.booking_type || s.booking_type || "").toUpperCase();
                                  const sTitle = (s.guest_name || s.reservation_details?.guest_name || "").toUpperCase();
                                  const s3H = sRT.includes("3 HOURS") || sBT.includes("3 HOURS") || sRT.includes("3H") || sBT.includes("3H") || sTitle.includes("3 HOURS") || sTitle.includes("3H");
                                  const s6H = sRT.includes("6 HOURS") || sBT.includes("6 HOURS") || sRT.includes("6H") || sBT.includes("6H") || sTitle.includes("6 HOURS") || sTitle.includes("6H");
                                  const sDayUse = sRT.includes("DAY USE") || sBT.includes("DAY USE") || sTitle.includes("DAY USE");
                                  const isSHourly = s3H || s6H || sDayUse;
                                  return sum + (isSHourly ? (s3H ? 30 : 50) : 0);
                                }, 0);
                                const barWidthPercent = is3H ? 30 : 50;
                                individualWidth = isHourly ? `calc(${barWidthPercent}% - ${offsetPercent > 0 ? internalGap : 0}px)` : totalAvailableWidth;
                                leftPos = `calc(${actualLeftMarginJoin}px + ${offsetPercent}% + ${offsetPercent > 0 ? (hasPriorCheckout ? 3 : internalGap) : 0}px)`;
                              } else {
                                // Start after ALL earlier hourly bars of this cell, not always at 50%: DAY USE (50%)
                                // + 3 HOURS (30%) end at 80%, and a stay starting at 50% covered the 3 HOURS bar.
                                const priorHourlyPercent = hasPriorCheckout ? prevBars.reduce((sum, s) => {
                                  const sRT = (s.reservation_details?.room_type || s.room_type || "").toUpperCase();
                                  const sBT = (s.reservation_details?.booking_type || s.booking_type || "").toUpperCase();
                                  const sTitle = (s.guest_name || s.reservation_details?.guest_name || "").toUpperCase();
                                  const s3H = sRT.includes("3 HOURS") || sBT.includes("3 HOURS") || sRT.includes("3H") || sBT.includes("3H") || sTitle.includes("3 HOURS") || sTitle.includes("3H");
                                  const s6H = sRT.includes("6 HOURS") || sBT.includes("6 HOURS") || sRT.includes("6H") || sBT.includes("6H") || sTitle.includes("6 HOURS") || sTitle.includes("6H");
                                  const sDayUse = sRT.includes("DAY USE") || sBT.includes("DAY USE") || sTitle.includes("DAY USE");
                                  return sum + (s3H ? 30 : (s6H || sDayUse) ? 50 : 0);
                                }, 0) : 0;
                                const startPercent = hasPriorCheckout ? Math.min(90, Math.max(50, priorHourlyPercent)) : 0;
                                const extraShrink = hasPriorCheckout ? startPercent - 50 : 0; // duration already starts at 50%
                                individualWidth = extraShrink > 0 ? `calc(${totalAvailableWidth} - ${extraShrink}%)` : totalAvailableWidth;
                                // ─── RIGHT-HALF START: handover with small gap
                                leftPos = hasPriorCheckout
                                  ? `calc(${startPercent}% - 0px + ${actualLeftMarginJoin}px)`
                                  : `${actualLeftMarginJoin}px`;
                              }

                              // Guest moved out of THIS room (the last shift is "from this room to another"): the old
                              // room's bar is only a record, a click does not open the booking sidebar (open it from the new room),
                              // and it has the checked-out colour: nobody is in this room any more
                              const shiftRooms = String(latestShiftMessage || "").match(/from\s+(\S+)\s+to\s+(\S+)/i);
                              const movedOutOfRoom = !!shiftRooms && shiftRooms[1] === String(room.room_number) && shiftRooms[2] !== String(room.room_number);

                              // CHECK IN NON AC: its own colour from Masters -> Room Status Icons; none set -> the CHECK IN AC colour
                              const baseColor = movedOutOfRoom ? getBarColor("CHECKED-OUT") : isCheckedIn ? (statusMap[status]?.color || (/NON\s?AC/.test(status) ? statusMap["CHECK IN AC"]?.color : null) || "red") : getBarColor(status);

                              // Shift bar detection: either ROOM SHIFT status, or a check-in bar that has relevant shift_details for THIS room
                              const hasShiftDetails = relevantShiftDetails.length > 0;
                              const isShiftRelatedBar = isShiftBar || hasShiftDetails;

                              // For shift-related bars: top half = baseColor, bottom half = black
                              const barBackground = isShiftRelatedBar
                                ? `linear-gradient(to bottom, ${baseColor} 70%, #0C5976 70%)`
                                : baseColor;

                              // DAY USE and hourly stays blink from check in until check out (2 days back always covers the stay)
                              // Short (one cell or less) bar carrying a shift message: no room for the name, so show only the shift text
                              const compactShiftBar = !!latestShiftMessage && duration <= 1;
                              // half-cell bar: "Shifted from 305 to 101" does not fit, show "From 305" / "To 101"
                              const shiftText = (() => {
                                if (!latestShiftMessage || duration > 0.5) return latestShiftMessage;
                                const m = String(latestShiftMessage).match(/from\s+(\S+)\s+to\s+(\S+)/i);
                                if (!m) return latestShiftMessage;
                                return String(m[2]) === String(room.room_number) ? `From ${m[1]}` : `To ${m[2]}`;
                              })();

                              const isBlinkingBar = !movedOutOfRoom && isCheckoutBlinking(slot, now, isShortStaySlot(slot) ? 2880 : blinkingMinutes);
                              // another stay is drawn on top of this bar from the same point: show this name on the right
                              const nameOnRight = !isMulti && isBehindSameStartBar(sIdx);

                              return (
                                <Tooltip
                                  key={sIdx}
                                  title={
                                    <Box sx={{ p: 0.5 }}>
                                      <Typography sx={{ fontSize: '11px', fontWeight: 'bold' }}>
                                        {displayTitle}
                                        {(() => {
                                          const comp = slot.check_in_details?.company_name || slot.reservation_details?.company_name || slot.company_name;
                                          return comp ? <span style={{ fontWeight: 'normal', opacity: 0.85 }}> | {String(comp).toUpperCase()}</span> : null;
                                        })()}
                                      </Typography>
                                      <Typography sx={{ fontSize: '10px', opacity: 0.8 }}>
                                        {(slot.check_in_details?.room_type || slot.reservation_details?.room_type || "N/A")} | {(slot.check_in_details?.booking_type || slot.reservation_details?.booking_type || "N/A")}
                                      </Typography>
                                    </Box>
                                  }
                                  arrow
                                  placement="top"
                                  disableHoverListener={isBlockBar || isMaintBar || isShiftBar}
                                  disableTouchListener={isBlockBar || isMaintBar || isShiftBar}
                                >
                                  <Box
                                    onClick={(e) => { e.stopPropagation(); if (!movedOutOfRoom) handleCellClick(room, day, e, slot); }}
                                    className={isBlinkingBar ? "checkout-blinking-bar" : ""}
                                    sx={{
                                      width: individualWidth,
                                      height: '82%',
                                      background: barBackground,
                                      backgroundColor: isShiftRelatedBar ? 'transparent' : baseColor,
                                      borderRadius: barBorderRadius,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: nameOnRight ? 'flex-end' : 'flex-start',
                                      px: compactShiftBar ? 1 : 1.5,
                                      position: 'absolute',
                                      left: leftPos,
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      zIndex: 10 + currentBarIdx + (status === 'CHECKED-OUT' || isShiftBar ? -5 : 50),
                                      cursor: movedOutOfRoom ? 'default' : 'pointer',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      transition: 'filter 0.2s, box-shadow 0.2s, border 0.2s',

                                      border: "1px solid #0D1525",
                                      filter: 'brightness(1.0) contrast(1.0)',
                                      boxSizing: "border-box",
                                      '&:hover': {
                                        transform: 'translateY(-50%)',
                                        zIndex: 100,
                                        filter: 'brightness(1.2) contrast(1.1)',
                                        boxShadow: '0 8px 16px rgba(0,0,0,0.5)',
                                        border: "1px solid #ffffff",
                                      }
                                    }}
                                  >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: compactShiftBar ? 0.25 : 0.5, overflow: 'hidden', minWidth: 0, ml: compactShiftBar ? -0.75 : 0 }}>
                                      {/* Repeat guest (2nd visit onwards): reservation or check-in phone may hold the history, so take the higher count.
                                          Kept outside the name text so the ellipsis / line height can't shrink it */}
                                      {Math.max(...[slot.visit_count, slot.reservation_details?.visit_count, slot.check_in_details?.visit_count].map(v => parseInt(v) || 0)) > 1 && (
                                        <img src={repeatGuestIcon} alt="" style={{ height: '28px', maxHeight: '100%', flexShrink: 0, display: 'block' }} />
                                      )}
                                      {!compactShiftBar && <Typography
                                        sx={{
                                          fontSize: "10.5px",
                                          fontWeight: "400",
                                          lineHeight: 1,
                                          whiteSpace: "nowrap",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          color: '#fff',
                                          textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                                          flexShrink: 1,
                                          minWidth: 0,
                                        }}
                                      >
                                        {displayTitle}
                                      </Typography>}
                                      {latestShiftMessage && (
                                        <Typography
                                          sx={{
                                            fontSize: "10.5px",
                                            fontWeight: "400",
                                            color: "#ffffff",
                                            whiteSpace: "nowrap",
                                            lineHeight: 1,
                                            flexShrink: compactShiftBar ? 1 : 0,
                                            minWidth: 0,
                                            overflow: compactShiftBar ? "hidden" : "visible",
                                            textOverflow: "ellipsis",
                                            textShadow: "0 1px 2px rgba(0,0,0,0.5)",
                                            ml: compactShiftBar ? 0 : 0.5
                                          }}
                                        >
                                          ↪ {shiftText}
                                        </Typography>
                                      )}
                                    </Box>
                                  </Box>
                                </Tooltip>
                              );
                            });
                          })()}
                        </td>
                      );
                    })}
                  </tr>
                );
              });
            })()}
          </tbody>
        </table>
      </Box>

      <Modal open={isReservationOpen} onClose={(e, r) => { if (r !== 'backdropClick') setIsReservationOpen(false); }} disableEscapeKeyDown disableEnforceFocus disableAutoFocus BackdropComponent={Backdrop} BackdropProps={{ timeout: 300, sx: { bgcolor: 'rgba(0,0,0,0.05)' } }} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', zIndex: 1250 }}>
        <Paper elevation={24} sx={{ outline: 'none', width: '85%', height: '94%', mr: 2, bgcolor: '#1a2236', border: '2px solid #4B90FC', boxShadow: '0 0 50px rgba(0,0,0,0.8)', overflow: 'hidden', display: 'flex', flexDirection: 'column', borderRadius: '12px' }}>
          {isReservationOpen && <ReservationForm onClose={() => { setIsReservationOpen(false); fetchCalendar(); }} initialData={selectedResData} />}
        </Paper>
      </Modal>

      <BookingDetailsSidebar open={isSidebarOpen} reservationId={sidebarResId} reservationData={selectedResData} onClose={() => { setIsSidebarOpen(false); setSidebarResId(null); setSelectedResData(null); }} onRollbackClick={(data) => { setLastCheckoutData(data); setIsRollbackFormOpen(true); setIsSidebarOpen(false); }} onRefresh={() => { fetchCalendar(); fetchTodayRoomData(); }} />

      <Modal open={isRollbackFormOpen} onClose={() => { setIsRollbackFormOpen(false); setLastCheckoutData(null); }} BackdropComponent={Backdrop} BackdropProps={{ timeout: 500, sx: { bgcolor: 'rgba(0,0,0,0.85)' } }}>
        <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 500, bgcolor: '#0b1120', border: '2px solid #4B90FC', borderRadius: '12px', boxShadow: 24, p: 0, overflow: 'hidden' }}>
          <Box sx={{ p: 2, bgcolor: '#1a2236', borderBottom: '1px solid #3a4a6b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '16px' }}>Roll Back Confirmation Form</Typography>
            <Typography sx={{ color: '#4B90FC', fontWeight: 'bold' }}>Room: {lastCheckoutData?.room_number}</Typography>
          </Box>
          <Box sx={{ p: 3 }}>
            <Paper variant="outlined" sx={{ bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid #253050', p: 2, mb: 3 }}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Guest Name</Typography>
                  <Typography sx={{ color: '#ffd700', fontWeight: 'bold', fontSize: '18px' }}>{lastCheckoutData?.check_in_guest_name || lastCheckoutData?.guest_name}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Company</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px', fontWeight: 'bold' }}>{lastCheckoutData?.company_name || "N/A"}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Booking Type</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px' }}>{lastCheckoutData?.room_type || "N/A"}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Room Type</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px' }}>{lastCheckoutData?.booking_type || "N/A"}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Food Plan</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px' }}>{lastCheckoutData?.ep_cp_plan || lastCheckoutData?.food_plan || "N/A"}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Check In Date</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px' }}>{dayjs(lastCheckoutData?.check_in_date).format("DD MMM YYYY")}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography sx={{ color: '#8faac8', fontSize: '11px' }}>Check Out Date</Typography>
                  <Typography sx={{ color: '#fff', fontSize: '13px' }}>{dayjs(lastCheckoutData?.check_out_date).format("DD MMM YYYY")}</Typography>
                </Grid>
              </Grid>
            </Paper>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button fullWidth variant="contained" onClick={handleConfirmRollback} sx={{ bgcolor: '#4B90FC', py: 1.5, fontWeight: 'bold' }}>PROCEED ROLLBACK</Button>
              <Button fullWidth variant="outlined" onClick={() => setIsRollbackFormOpen(false)} sx={{ color: '#8faac8', borderColor: '#3a4a6b' }}>CANCEL</Button>
            </Box>
          </Box>
        </Box>
      </Modal>

      <Menu anchorEl={roomAnchor} open={Boolean(roomAnchor)} onClose={handleStatusResetClose} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }} PaperProps={{ sx: { bgcolor: '#0c1726', color: '#e0e6f0', border: '1px solid #2a5566', borderTop: '2px solid #3ff0f0', borderRadius: '0px', minWidth: '190px', boxShadow: '0 8px 24px rgba(0,0,0,0.6)', '& .MuiList-root': { py: 0 }, '& .MuiMenuItem-root': { fontSize: '11px', fontWeight: 400, letterSpacing: '0.3px', minHeight: '30px', height: '30px', px: 1.5, py: 0, borderBottom: '1px solid #1c3346', borderLeft: '3px solid transparent', '&:last-of-type': { borderBottom: 'none' } }, '& .MuiMenuItem-root:hover, & .MuiMenuItem-root.Mui-focusVisible': { background: 'linear-gradient(180deg, #1fa3a3 0%, #11666d 50%, #0b3c47 100%)', borderLeftColor: '#3ff0f0', color: '#ffffff', textShadow: '0 1px 2px rgba(0,0,0,0.6)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)' } } }}>
        {(() => {
          if (!activeRoom || !activeRoom.todayData) return null;
          const status = (activeRoom.todayData.status || "").toUpperCase().trim();
          const userRole = (localStorage.getItem('role') || '').toLowerCase();
          const isUser = userRole === 'user';

          const isAvailableStrict = status === "AVAILABLE" || status === "VACANT" || status === "AVAILABLE ROOM";
          const isNotReadyStrict = status === "NOT READY" || status === "NOTREADY" || status.includes("IN PROGRESS NOT READY");
          const isRoomShift = status.includes("ROOM SHIFT") || status.includes("ROOMSHIFT");
          const isCheckin = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => status.includes(s)) && status !== "CHECKED-OUT";
          const isBlock = status === "BLOCK" || status === "BLOCK ROOM";
          const isMaintenanceStrict = status === "MAINTENANCE" || status === "MAINTAINANCE";
          
          // Also check for active check-in from old dates
          const hasOldActiveCheckin = activeRoom.hasActiveCheckinFromOldDates;
          const isOccupiedOrCheckedIn = isCheckin || hasOldActiveCheckin;

          const showAvailable = !isAvailableStrict && !isOccupiedOrCheckedIn;
          const showNotReady = !isNotReadyStrict && !isRoomShift && !isCheckin && !isBlock && !isMaintenanceStrict && !hasOldActiveCheckin;

          // Block check-in if room already has an active occupant (even from old dates)
          const canCheckin = !isNotReadyStrict && !isCheckin && !isBlock && !isMaintenanceStrict && !hasOldActiveCheckin;

          // Hide ROLL BACK CHECK OUT if room currently has an active occupant/check-in
          const canRollback = !isUser && lastCheckoutData && !isOccupiedOrCheckedIn;

          // No room shift once the stay is in its check-out window (same rule as the blinking bar)
          const isCheckoutDue = isCheckoutBlinking(activeRoom.todayData.primarySlot || activeRoom.todayData, dayjs(), blinkingMinutes);

          return (
            <>
              {showAvailable && <MenuItem onClick={handleMakeAvailable}>AVAILABLE</MenuItem>}
              {showNotReady && <MenuItem onClick={handleMakeNotReady}>NOT READY</MenuItem>}

              {/* Mistake Shift / Mistake Guest / Remove Check-In / Check-In Update / Check Out / Additional Services / Room Advance: opened from the Booking Details panel (room click) */}

              {canCheckin && <MenuItem onClick={handleCheckinClick}>CHECK-IN</MenuItem>}

              {!isCheckoutDue && <MenuItem onClick={() => navigate("/room-shift", { state: { old_room_number: activeRoom?.room_number } })}>ROOM SHIFT</MenuItem>}
              <MenuItem onClick={() => navigate("/create-maintenance", { state: { room_number: activeRoom?.room_number } })}>CREATE MAINTENANCE</MenuItem>
              {!isUser && <MenuItem onClick={() => navigate("/update-maintenance", { state: { room_number: activeRoom?.room_number } })}>UPDATE MAINTENANCE</MenuItem>}
              {canRollback && (
                <MenuItem onClick={() => { setIsRollbackFormOpen(true); handleStatusResetClose(); }}>ROLL BACK CHECK OUT</MenuItem>
              )}
            </>
          );
        })()}
      </Menu>
      <DaySlotsDialog date={slotsDate} onClose={() => setSlotsDate(null)}
        onPick={(slot) => { setSlotsDate(null); setSelectedResData(null); navigate("/reservation-form", { state: { slotPrefill: slot } }); }} />
      <PendingActionsModal
        open={isPendingActionsOpen}
        onClose={() => {
          // Only allow close if admin, or no pending items
          if (isAdmin || !pendingHasItems) {
            setIsPendingActionsOpen(false);
          }
        }}
      />
    </Box>
  );
}