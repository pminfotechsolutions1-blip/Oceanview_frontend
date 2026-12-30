import React, { useState, useEffect, useRef, useCallback } from "react";
import dayjs from "dayjs";
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  Collapse,
  CircularProgress,
  Modal,
  Backdrop,
  Menu,
  MenuItem,
  Button,
  Paper,
  Tooltip
} from "@mui/material";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { logoutUser } from "../../redux/actions/loginAction";
import { toast } from "react-toastify";
import API from "../../API/API";
import { getImageUrl as fetchImageUrl } from "../../utils/getImageUrl";
import ReservationForm from "../ReservationForm";
import BookingDetailsSidebar from "../BookingDetailsSidebar";
import repeatGuestIcon from "../../assets/repeat_guest_icon.png";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

const SIDEBAR_WIDTH = 170;

const menuItems = [
  { text: "FULL DASHBOARD", path: "/" },
  { text: "DASHBOARD", path: "/room-master" },
  { text: "CHECK IN", path: "/checkin-form" },
  { text: "ROOM SHIFT", path: "/room-shift" },
  { text: "ROOM MAINTENANCE", path: "/room-maintenance" },
  { text: "ADDITIONAL SERVICES", path: "/additional-services" },
  { text: "MASTERS PAGE", path: "/masters-page" },
];

const reportItems = [
  { text: "DAY TRANSACTION", path: "/day-amount-transactions" },
  { text: "ADVANCE DATA", path: "/advance-data-report" },
  { text: "CREDIT REPORT", path: "/credit-report" },
  { text: "PRESENT ROOM STATUS", path: "/room-status-report" },
  { text: "GUEST SUMMARY", path: "/guest-summary-report" },
  { text: "LOW PRICE DATA REPORT", path: "/low-price-data-report" },
];

const BAR_COLORS = {
  "RESERVED": "#00aaff",
  "RESERVED ROOM": "#00aaff",
  "OCCUPIED": "red",
  "CHECKINAC": "red",
  "AVAILABLE": "transparent",
  "NOTREADY": "transparent",
  "MAINTENANCE": "#808080",
  "MAINTAINANCE": "#808080",
  "ROOM SHIFT": "#146A8F",
  "CHECKED-OUT": "#808080",
  "CHECKEDIN": "red",
  "BLOCK": "#808080"
};

const EXCLUDED_STATUSES = ["VACANT", "AVAILABLE", "AVAILABLE ROOM"];
const MAINTENANCE_STATUSES = ["MAINTENANCE", "MAINTAINANCE"];
const SHIFT_STATUSES = ["ROOM SHIFT", "ROOMSHIFT"];

export default function FullDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const [reportsOpen, setReportsOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(dayjs().subtract(1, 'day').format("YYYY-MM-DD"));
  const [summary, setSummary] = useState({ Occupied: 0, Available: 0, Reserved: 0, NotReady: 0, Maintenance: 0, Block: 0 });
  const [loading, setLoading] = useState(true);
  const [calendarData, setCalendarData] = useState(null);
  const [statusMap, setStatusMap] = useState({});

  const [isReservationOpen, setIsReservationOpen] = useState(false);
  const [selectedResData, setSelectedResData] = useState(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarResId, setSidebarResId] = useState(null);

  const [roomAnchor, setRoomAnchor] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);

  const scrollRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  const fetchSummary = async (date) => {
    try {
      const activeDate = date || currentDate;
      const res = await api.get(`api/room-master/summary?date=${activeDate}`);
      if (res?.data?.report) setSummary(res.data.report);
    } catch (e) { console.error("Summary fetch failed", e); }
  };

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/room-masters/calendar?date=${currentDate}`);
      setCalendarData(res?.data || res);
    } catch (error) { console.error("Failed to fetch calendar", error); }
    finally { setLoading(false); }
  }, [currentDate]);

  useEffect(() => {
    fetchSummary(currentDate);
    fetchCalendar();
  }, [currentDate, fetchCalendar]);

  const fetchStatusIcons = async () => {
    try {
      const res = await api.get("api/room-status-icons");
      const data = res?.data?.data || res?.data || [];
      const map = {};
      data.forEach(item => { if (item.name) map[item.name.toUpperCase()] = item; });
      setStatusMap(map);
    } catch (e) { }
  };

  useEffect(() => { fetchStatusIcons(); }, []);

  const handleLogout = () => {
    dispatch(logoutUser(navigate));
  };

  const handleMouseDownDrag = (e) => {
    if (!e.shiftKey) return;
    setIsDragging(true);
    setDragStart({ x: e.pageX, y: e.pageY, scrollLeft: scrollRef.current.scrollLeft, scrollTop: scrollRef.current.scrollTop });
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

  const handleDateShift = (direction) => {
    let newDate = currentDate;
    if (direction === 'prev') newDate = dayjs(currentDate).subtract(1, 'day').format("YYYY-MM-DD");
    else if (direction === 'next') newDate = dayjs(currentDate).add(1, 'day').format("YYYY-MM-DD");
    else if (direction === 'today') newDate = dayjs().subtract(1, 'day').format("YYYY-MM-DD");
    setCurrentDate(newDate);
  };

  const getDayDetails = (dayRaw, room = null) => {
    if (!dayRaw) return { status: "", guest_name: "", reservation_id: null, check_out_date: null, isReserved: false, isMaintenance: false, isShift: false, room_number: room?.room_number, room_id: room?.room_id };
    const activeSlots = dayRaw.slots?.filter(s => s.status && !EXCLUDED_STATUSES.includes(s.status.toUpperCase())) || [];
    let reservedSlot = activeSlots.find(s => SHIFT_STATUSES.includes(s.status.toUpperCase()));
    if (!reservedSlot) reservedSlot = activeSlots.find(s => MAINTENANCE_STATUSES.includes(s.status.toUpperCase()));
    if (!reservedSlot) reservedSlot = activeSlots.find(s => s.status.toUpperCase().includes("IN PROGRESS"));
    if (!reservedSlot) {
      reservedSlot = activeSlots.find(s =>
        !MAINTENANCE_STATUSES.includes(s.status.toUpperCase()) &&
        !SHIFT_STATUSES.includes(s.status.toUpperCase()) &&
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
      const resId = reservedSlot.check_in_id || reservedSlot.reservation_id || reservedSlot.booking_id || reservedSlot.reservation_details?.id || dayRaw.reservation_id;

      let guest = reservedSlot.guest_name || reservedSlot.reservation_details?.guest_name || dayRaw.guest_name || "";
      return {
        ...dayRaw, status: upperStatus, guest_name: guest,
        id: resId, reservation_id: reservedSlot.reservation_id || resId, check_in_id: reservedSlot.check_in_id,
        isReserved: true, isMaintenance: isMaint, isShift: isShift, primarySlot: reservedSlot,
        food_plan: reservedSlot.reservation_details?.food_plan || dayRaw.food_plan || "",
        status_icon: reservedSlot.status_icon,
        room_number: room?.room_number || dayRaw.room_number,
        room_id: room?.room_id || dayRaw.room_id
      };
    }
    return {
      ...dayRaw,
      status: (dayRaw.status || "").toUpperCase(),
      isReserved: dayRaw.status && !EXCLUDED_STATUSES.includes(dayRaw.status.toUpperCase()),
      room_number: room?.room_number || dayRaw.room_number,
      room_id: room?.room_id || dayRaw.room_id
    };
  };

  const getBarColor = (status) => BAR_COLORS[status.toUpperCase()] || "#4B90FC";
  const getImageUrl = (path) => fetchImageUrl(path);

  const handleCellClick = (room, day, event, specificSlot = null) => {
    const dayRaw = room.calendar.find(c => dayjs(c.date).isSame(day, 'day'));
    const todayData = specificSlot ? getDayDetails({ ...dayRaw, slots: [specificSlot] }, room) : getDayDetails(dayRaw, room);
    if (todayData.isReserved && !todayData.isMaintenance && !todayData.isShift) {
      setSidebarResId(todayData.id);
      setSelectedResData(todayData);
      setIsSidebarOpen(true);
    } else {
      setActiveRoom({ ...room, todayData });
      setRoomAnchor(event.currentTarget);
    }
  };

  const handleStatusResetClose = () => setRoomAnchor(null);
  const handleMakeAvailable = async () => {
    if (!activeRoom) return;
    try {
      await api.post("api/room-status/reset", { room_id: activeRoom.room_id, status: "AVAILABLE" });
      toast.success("Room status reset");
      fetchCalendar();
    } catch (e) { toast.error("Update failed"); }
    handleStatusResetClose();
  };
  const handleMakeNotReady = async () => {
    if (!activeRoom) return;
    try {
      await api.post("api/room-status/reset", { room_id: activeRoom.room_id, status: "NOTREADY" });
      toast.success("Room set to Not Ready");
      fetchCalendar();
    } catch (e) { toast.error("Update failed"); }
    handleStatusResetClose();
  };
  const handleRemoveCheckin = async () => {
    const cid = activeRoom?.todayData?.id || activeRoom?.todayData?.reservation_id;
    if (!cid) return;
    if (await appConfirm("Remove this check-in?")) {
      try {
        await api.delete(`api/checkins/${cid}`);
        toast.success("Removed");
        fetchCalendar();
      } catch (e) { toast.error("Delete failed"); }
    }
    handleStatusResetClose();
  };

  const handleNewBooking = () => {
    navigate("/reservation-form", { state: { initialData: { room_id: activeRoom?.room_id, room_number: activeRoom?.room_number, check_in_date: dayjs().format("YYYY-MM-DD") } } });
    handleStatusResetClose();
  };
  const handleCheckinClick = () => {
    navigate("/checkin-form", { state: { room_id: activeRoom?.room_id, room_number: activeRoom?.room_number } });
    handleStatusResetClose();
  };

  const days = Array.from({ length: 7 }, (_, i) => dayjs(currentDate).add(i, 'day'));

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: '#0E1729', color: '#fff', overflow: 'hidden' }}>
      <Drawer variant="permanent" sx={{ width: SIDEBAR_WIDTH, '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, bgcolor: '#1a2236', color: '#fff', borderRight: '1px solid #2d3748' } }}>
        <Box sx={{ p: 2, textAlign: 'center' }}><Typography variant="h6" sx={{ fontWeight: 800, color: '#4B90FC', fontSize: '14px' }}>SUN ENT</Typography></Box>
        <List sx={{ px: 1 }}>
          {menuItems.map((item) => (
            <ListItem key={item.text} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton onClick={() => navigate(item.path)} sx={{ borderRadius: '8px', py: 0.7, bgcolor: location.pathname === item.path ? 'rgba(75, 144, 252, 0.15)' : 'transparent' }}>
                <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: '10px', color: location.pathname === item.path ? '#4B90FC' : '#cbd5e0' }} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
        <Box sx={{ mt: 'auto', p: 2 }}><Button fullWidth variant="outlined" size="small" onClick={handleLogout} sx={{ fontSize: '10px' }}>LOGOUT</Button></Box>
      </Drawer>

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#111927', borderBottom: '1px solid #2d3748' }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Typography sx={{ fontSize: '14px', fontWeight: 800 }}>DASHBOARD</Typography>
          </Box>
          <Box sx={{ display: "flex", bgcolor: "#1a2236", borderRadius: "8px", p: "2px" }}>
            <Button size="small" onClick={() => handleDateShift('prev')}>{"<"}</Button>
            <Button size="small" onClick={() => handleDateShift('today')} sx={{ color: "#fff", fontSize: '11px' }}>{dayjs(currentDate).format("DD MMM YYYY")}</Button>
            <Button size="small" onClick={() => handleDateShift('next')}>{">"}</Button>
          </Box>
        </Box>

        {loading ? <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}><CircularProgress /></Box> : (
          <Box ref={scrollRef} onMouseDown={handleMouseDownDrag} onMouseMove={handleMouseMoveDrag} onMouseUp={handleMouseUpDrag} sx={{ flex: 1, overflow: 'auto' }}>
            <table style={{ width: '100%', minWidth: '1200px', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <thead>
                <tr>
                  <th style={{ width: '130px', position: 'sticky', left: 0, zIndex: 100, background: '#1a2236', color: '#cbd5e0', padding: '10px', fontSize: '11px' }}>ROOM</th>
                  {days.map((day, idx) => (
                    <th key={idx} style={{ background: '#1a2236', color: '#cbd5e0', padding: '8px', fontSize: '10px', textAlign: 'center' }}>
                      <Typography sx={{ fontSize: '9px', opacity: 0.6 }}>{day.format("ddd")}</Typography>
                      <Typography sx={{ fontSize: '12px', fontWeight: 800 }}>{day.format("DD")}</Typography>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(calendarData?.data || []).map((room, rIdx) => {
                  const todayStr = dayjs().format("YYYY-MM-DD");
                  const todayDataRaw = room.calendar.find(c => c.date === todayStr) || room.calendar[0] || {};
                  const tomorrowStr = dayjs().add(1, 'day').format("YYYY-MM-DD");
                  const tomorrowDataRaw = room.calendar.find(c => c.date === tomorrowStr) || {};
                  const todayData = getDayDetails(todayDataRaw, room);
                  let currentStatus = todayData.status || "";
                  const isPendingReservation = currentStatus.includes("RESERVED") && !todayData.check_in_id;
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
                  let iconPath = todayData.status_icon || statusMap[currentStatus.toUpperCase()]?.icon;
                  if (!iconPath && currentStatus.includes("IN PROGRESS")) {
                    if (currentStatus.includes("AVAILABLE")) iconPath = statusMap["AVAILABLE"]?.icon || statusMap["AVAILBLE"]?.icon;
                    else if (currentStatus.includes("NOT READY") || currentStatus.includes("NOTREADY")) iconPath = statusMap["NOTREADY"]?.icon || statusMap["NOT READY"]?.icon;
                  }

                  return (
                    <tr key={rIdx} style={{ height: '45px' }}>
                      <td style={{ position: 'sticky', left: 0, zIndex: 90, background: '#0E1729', borderBottom: '1px solid #2d3748', borderRight: '2px solid #2d3748', padding: 0 }}>
                        <Box sx={{ height: '45px', width: '130px', position: 'relative' }}>
                          {iconPath && <img src={getImageUrl(iconPath)} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "fill", zIndex: 0 }} alt="" />}
                          <Box sx={{ position: "relative", zIndex: 1, width: "100%", height: "100%", display: "flex", alignItems: "center", px: 1 }}>
                            <Typography sx={{ fontSize: "12px", fontWeight: "800", color: "#fff", textShadow: "1px 1px 3px #000" }}>{room.room_number}</Typography>
                            <Typography sx={{ fontSize: "8px", fontWeight: "700", ml: 'auto', color: '#fff' }}>{todayData.food_plan}</Typography>
                          </Box>
                        </Box>
                      </td>
                      {days.map((day, dIdx) => {
                        const dayDataRaw = room.calendar.find(c => dayjs(c.date).isSame(day, 'day'));
                        const activeSlots = dayDataRaw?.slots?.filter(s => s.status && !EXCLUDED_STATUSES.includes(s.status.toUpperCase())) || [];
                        return (
                          <td key={dIdx} onClick={(e) => handleCellClick(room, day, e)} style={{ borderBottom: "1px dashed #576478", borderRight: "1px dashed #576478", position: "relative" }}>
                            {(() => {
                              let renderIdx = 0;
                              return activeSlots.map((slot, sIdx) => {
                                const isCheckedOut = slot.reservation_details?.status === "Checked-Out";
                                const isCheckedIn = slot.reservation_details?.status === "Checked-In" || ["CHECKIN", "OCCUPIED", "INAC"].some(s => slot.status.toUpperCase().includes(s));
                                
                                let status = slot.status.toUpperCase();
                                if (isCheckedOut) status = "CHECKED-OUT";

                                const resId = slot.check_in_id || slot.reservation_id || slot.booking_id || slot.guest_name;
                                let isStart = false;
                                const prevDay = day.subtract(1, 'day');
                                const prevDataRaw = room.calendar.find(c => dayjs(c.date).isSame(prevDay, 'day'));
                                if (!prevDataRaw?.slots?.some(ps => (ps.check_in_id || ps.reservation_id || ps.booking_id || ps.guest_name) === resId)) isStart = true;
                                if (!isStart) return null;
                                
                                const currentBarIdx = renderIdx++;

                                let duration = 0;
                                for (let i = 0; i < 7 - dIdx; i++) {
                                  const checkDay = day.add(i, "day");
                                  const checkDataRaw = room.calendar.find(c => dayjs(c.date).isSame(checkDay, "day"));
                                  if (checkDataRaw?.slots?.some(cs => (cs.check_in_id || cs.reservation_id || cs.booking_id || cs.guest_name) === resId)) duration++;
                                  else break;
                                }
                                
                                let leftOffset = 5;
                                let barWidth = `calc(${(duration * 100)}% - 10px)`;
                                let calculatedLeft = `${leftOffset}px`;
                                
                                const rt = (slot.reservation_details?.room_type || "").toUpperCase();
                                if (rt === "3 HOURS") { 
                                  barWidth = `calc(33.33% - 2px)`; 
                                  calculatedLeft = `calc(${currentBarIdx * 33.33}% + 2px)`;
                                } else if (rt === "6 HOURS") { 
                                  barWidth = `calc(50% - 2px)`; 
                                  calculatedLeft = `calc(${currentBarIdx * 50}% + 2px)`;
                                } else if (activeSlots.length > 1) {
                                  barWidth = `calc(${100 / activeSlots.length}% - 2px)`;
                                  calculatedLeft = `calc(${currentBarIdx * (100 / activeSlots.length)}% + 2px)`;
                                }

                                const baseColor = isCheckedIn ? (statusMap[status]?.color || "red") : getBarColor(status);

                                return (
                                  <Tooltip key={sIdx} title={slot.guest_name || "RESERVED"} arrow placement="top">
                                    <Box onClick={(e) => { e.stopPropagation(); handleCellClick(room, day, e, slot); }} sx={{ position: "absolute", left: calculatedLeft, top: "6px", bottom: "6px", width: barWidth, background: baseColor, borderRadius: '25px', display: 'flex', alignItems: 'center', px: 1, zIndex: 10, border: '1px solid rgba(255,255,255,0.2)' }}>
                                      <Typography sx={{ fontSize: "9px", color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {/* Repeat guest (2nd visit onwards): reservation or check-in phone may hold the history, so take the higher count */}
                                      {Math.max(...[slot.visit_count, slot.reservation_details?.visit_count, slot.check_in_details?.visit_count].map(v => parseInt(v) || 0)) > 1 && <img src={repeatGuestIcon} alt="" style={{ height: '22px', verticalAlign: 'middle', marginRight: '3px' }} />}
                                      {slot.guest_name || "RESERVED"}
                                    </Typography>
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
                })}
              </tbody>
            </table>
          </Box>
        )}
      </Box>

      <Modal open={isReservationOpen} onClose={() => setIsReservationOpen(false)} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
        <Paper elevation={24} sx={{ width: '85%', height: '94%', mr: 2, bgcolor: '#1a2236', border: '2px solid #4B90FC', borderRadius: '12px', overflow: 'hidden' }}>
          {isReservationOpen && <ReservationForm onClose={() => { setIsReservationOpen(false); fetchCalendar(); }} initialData={selectedResData} />}
        </Paper>
      </Modal>
      <BookingDetailsSidebar open={isSidebarOpen} reservationId={sidebarResId} reservationData={selectedResData} onClose={() => { setIsSidebarOpen(false); setSidebarResId(null); }} />
      <Menu anchorEl={roomAnchor} open={Boolean(roomAnchor)} onClose={handleStatusResetClose} PaperProps={{ sx: { bgcolor: '#0E1729', color: '#fff', border: '1px solid #3a4a6b' } }}>
        <MenuItem onClick={handleMakeAvailable}>AVAILABLE</MenuItem>
        <MenuItem onClick={handleMakeNotReady}>NOT READY</MenuItem>
        <MenuItem onClick={handleCheckinClick}>CHECK-IN</MenuItem>
        <MenuItem onClick={handleNewBooking}>NEW RESERVATION</MenuItem>
      </Menu>
    </Box>
  );
}
