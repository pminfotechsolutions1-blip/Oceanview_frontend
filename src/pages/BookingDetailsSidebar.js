import React, { useState, useEffect, useRef } from "react";
import FrutigerButton from "../components/FrutigerButton";
import { Box, Typography, CircularProgress, Divider, Grid, Drawer } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import BeveragesModal from "./stock/BeveragesModal";
import RoomItemsModal from "./stock/RoomItemsModal";
import { useConfirm } from "../components/common/ConfirmDialog";
import { CheckCircle, EventNote, Login } from "@mui/icons-material";

const api = new API();

export default function BookingDetailsSidebar({ open, reservationId, reservationData, onClose, onEdit, onRefresh }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [confirmPopup, askConfirm] = useConfirm();
  const [bevOpen, setBevOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [showRooms, setShowRooms] = useState(false);
  const [showMore, setShowMore] = useState(false);
  useEffect(() => { setShowRooms(false); setShowMore(false); }, [reservationId, open]);
  const moreRef = useRef(null);
  // Check-Out page "Ch-Out Time Update" saves the new check-out time in api/checkin-time: show that time here
  const [updatedOutTime, setUpdatedOutTime] = useState(null);
  const liveCheckinId = data?.check_in_details?.id || data?.check_in_id;
  useEffect(() => {
    setUpdatedOutTime(null);
    if (!open || !liveCheckinId || String(liveCheckinId).startsWith("RES-")) return;
    let alive = true;
    api.get(`api/checkin-time?checkin_id=${liveCheckinId}`, null, true)
      .then((res) => { const t = res?.data?.time || res?.time; if (alive && t) setUpdatedOutTime(t); })
      .catch(() => {});
    return () => { alive = false; };
  }, [open, liveCheckinId]);
  // when "More" opens, scroll the sidebar so the extra buttons come into view
  useEffect(() => {
    if (showMore && moreRef.current) {
      setTimeout(() => moreRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    }
  }, [showMore]);

  const handleRemoveCheckin = async (checkinId, roomNumber) => {
    if (!checkinId) { toast.error("No active check-in found to remove"); return; }
    const confirmed = await askConfirm(`Are you sure you want to REMOVE Check-In for Room ${roomNumber}?`, { title: "Remove Check-In" });
    if (!confirmed) return;
    setRemoving(true);
    try {
      await api.delete(`api/check-ins/${checkinId}`);
      toast.success("Check-In removed successfully");
      onClose();
      if (onRefresh) onRefresh();
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to remove Check-In");
    } finally {
      setRemoving(false);
    }
  };

  useEffect(() => {
    if (open) {
      if (reservationData) setData(reservationData);
      if (reservationId || reservationData?.guest_name || reservationData?.id || reservationData?.reservation_id) {
        fetchReservation();
      }
    } else {
      setData(null);
    }
  }, [open, reservationId]);

  const fetchReservation = async () => {
    setLoading(true);
    try {
      const rId = reservationId || reservationData?.reservation_id || reservationData?.id;
      const cId = reservationData?.check_in_id || reservationData?.primarySlot?.check_in_id || reservationData?.check_in_details?.id;
      const roomNum = reservationData?.room_number || reservationData?.primarySlot?.reservation_details?.room_number || reservationData?.check_in_details?.room_number || reservationData?.primarySlot?.room_number;
      const roomId = reservationData?.room_id || reservationData?.room_master_id || reservationData?.primarySlot?.room_id;
      const statusRaw = (reservationData?.status || "").toUpperCase().replace(/[-\s]+/g, "");

      const isCheckin = ["CHECKIN", "OCCUPIED", "INAC"].some(s => statusRaw.includes(s)) && !statusRaw.includes("OUT");
      const isCheckout = statusRaw.includes("OUT") || statusRaw.includes("CHECKEDOUT");

      // --- Determine which reservation ID to call ---
      const reservationRId = reservationData?.reservation_id || (rId !== cId ? rId : null);

      const [resApi, chkApi] = await Promise.all([
        // 1. Reservation API
        (reservationRId && reservationRId !== "MAINTENANCE" && reservationRId !== "ROOM_SHIFT" && reservationRId !== "BLOCK")
          ? api.get(`api/reservations/${reservationRId}`, null, true).catch(() => null)
          : (rId && rId !== "MAINTENANCE" && rId !== "ROOM_SHIFT" && rId !== "BLOCK")
            ? api.get(`api/reservations/${rId}`, null, true).catch(() => null)
            : Promise.resolve(null),

        // 2. Check-in API — prefer direct check-in fetch (has full billing data)
        //    Fall back to current-guest or last-checkout by room
        (() => {
          if (isCheckin && roomNum) {
            return api.get(`api/room-masters/current-guest?room_number=${roomNum}`, null, true)
              .then(res => {
                const d = res?.data?.data || res?.data;
                const active = Array.isArray(d) ? d[0] : d;
                if (active && active.id) return res;
                if (cId && cId !== "MAINTENANCE" && cId !== "ROOM_SHIFT") {
                  return api.get(`api/check-ins/${cId}`, null, true);
                }
                return res;
              })
              .catch(() => {
                if (cId && cId !== "MAINTENANCE" && cId !== "ROOM_SHIFT") {
                  return api.get(`api/check-ins/${cId}`, null, true).catch(() => null);
                }
                return null;
              });
          }
          if (cId && cId !== "MAINTENANCE" && cId !== "ROOM_SHIFT") {
            return api.get(`api/check-ins/${cId}`, null, true).catch(() => null);
          }
          if (isCheckout && roomId) {
            return api.get(`api/check-ins/last-checkout/${roomId}`, null, true).catch(() => null);
          }
          return Promise.resolve(null);
        })()
      ]);

      let resData = resApi?.data?.data || resApi?.data;
      if (Array.isArray(resData)) resData = resData[0];

      let chkData = chkApi?.data?.data || chkApi?.data;
      if (Array.isArray(chkData)) chkData = chkData[0];

      // Validation guard: ensure check-in data matches the requested room number to prevent cross-room data leakage
      if (chkData && roomNum && chkData.room_number) {
        const chkRooms = String(chkData.room_number).split(',').map(r => r.trim());
        const primaryRoom = String(roomNum).split(',')[0].trim();
        if (!chkRooms.includes(primaryRoom)) {
          console.warn(`Mismatch in check-in data: expected room ${primaryRoom}, but received check-in for room ${chkData.room_number}. Discarding mismatched chkData.`);
          chkData = null;
        }
      }

      // Pick financial values — prefer chkData (direct check-in) as it has full billing.
      // Fall back to resData, then reservationData prop.
      const getValidValue = (...args) => {
        for (const arg of args) {
          if (arg !== undefined && arg !== null && arg !== "") {
            return parseFloat(arg);
          }
        }
        return 0;
      };

      const grossAmt = getValidValue(
        chkData?.total_gross, chkData?.total_gross_amt,
        resData?.total_gross, resData?.total_gross_amt, resData?.gross_amount,
        reservationData?.total_gross, reservationData?.total_gross_amt
      );
      const advAmt = getValidValue(
        chkData?.advance_amt, chkData?.advance,
        resData?.advance_amt, resData?.advance,
        reservationData?.advance_amt
      );
      const balAmt = getValidValue(
        chkData?.balance_amt, chkData?.balance,
        resData?.balance_amt, resData?.balance,
        reservationData?.balance_amt
      );

      setData(prev => ({
        ...prev,
        ...(reservationData || {}),
        ...(resData || {}),
        ...(chkData || {}),
        // Status is per ROOM: the reservation API returns the group status (e.g. "Partially Checked-Out"
        // once other rooms of a multi-room booking checked out). A room without its own check-in keeps
        // the room grid's status (Reserved), so it is not shown as "Check Out".
        status: chkData?.status || reservationData?.status || resData?.status || prev?.status,
        // Re-pin financials so chkData zeros cannot overwrite reservoir values
        total_gross: grossAmt,
        total_gross_amt: grossAmt,
        advance_amt: advAmt,
        balance_amt: balAmt,
        reservation_details: resData || reservationData?.reservation_details,
        check_in_details: chkData || reservationData?.check_in_details
      }));
    } catch (error) {
      console.error("Sidebar fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatT = (tString) => {
    if (!tString) return "12:00 AM";
    const arr = tString.split(":");
    if (arr.length >= 2) {
      let h = parseInt(arr[0], 10);
      let m = arr[1];
      let ampm = h >= 12 ? "PM" : "AM";
      if (h === 0) h = 12; else if (h > 12) h = h - 12;
      return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
    }
    return tString;
  };

  // ---------- dark glossy theme (same look as the mobile room details) ----------
  const C = {
    pageBg: "radial-gradient(ellipse at top, #0c2433 0%, #061019 60%)",
    label: "#8fb3cf",
    value: "#ffffff",
    red: "#ff4f5e",
    blue: "#4fa8ff",
    gold: "#ffd166",
  };
  const cardS = {
    background: "linear-gradient(180deg, #0c2232 0%, #081822 100%)",
    border: "1px solid rgba(64,170,230,0.45)",
    borderRadius: "10px",
    boxShadow: "0 0 10px rgba(30,140,220,0.25), inset 0 1px 0 rgba(255,255,255,0.06)",
    overflow: "hidden",
  };
  const headBar = {
    display: "flex", alignItems: "center", justifyContent: "space-between", px: 1.4, py: 0.7,
    background: "linear-gradient(90deg, rgba(23,120,185,0.55) 0%, rgba(10,60,100,0.2) 100%)",
    borderBottom: "1px solid rgba(64,170,230,0.35)",
  };
  const headTitle = { color: "#e6f4ff", fontSize: "13px", fontWeight: "600", letterSpacing: "0.4px", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 0.7 };
  const headUser = { color: "#b9d9f2", fontSize: "11px", fontWeight: "600" };
  const lbl = { color: C.label, fontSize: "11px", fontWeight: "600", mb: 0.2 };
  const val = { fontSize: "12px", fontWeight: "600", color: C.value, textTransform: "uppercase", wordBreak: "break-word" };
  const statBox = {
    display: "flex", alignItems: "center", mt: 1.2, py: 0.6, borderRadius: "8px",
    background: "rgba(10,84,131,0.25)", border: "1px solid rgba(124,195,255,0.25)",
  };
  const statDiv = <Divider orientation="vertical" flexItem sx={{ borderColor: "rgba(124,195,255,0.2)" }} />;
  const statL = { color: C.label, fontSize: "10.5px", fontWeight: "600" };
  const statV = { color: C.value, fontSize: "16px", fontWeight: "700", lineHeight: 1.15 };
  const amtRow = { display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.4 };
  const amtL = { color: "#c9d6e6", fontSize: "11px", fontWeight: "600" };
  const amtV = { color: C.value, fontSize: "12.5px", fontWeight: "700" };
  // sidebar buttons use <FrutigerButton> (src/components/FrutigerButton.js)

  return (
    <>
    {confirmPopup}
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100vw', sm: 400 },
          maxWidth: '100vw',
          background: C.pageBg,
          bgcolor: "#061019",
          p: 1.2,
          pt: { xs: 7.5, sm: 8.5 },
          pb: 1.2,
          height: '100%',
          boxSizing: 'border-box',
          overflowY: 'auto'
        }
      }}
    >
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress sx={{ color: C.blue }} /></Box>
      ) : !data ? (
        <Box sx={{ textAlign: 'center', mt: 10 }}><Typography sx={{ color: C.label }}>No Data Found</Typography></Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', pb: 0 }}>

          {/* 1. TOP HEADER CARD */}
          {(() => {
            const statusRaw = (data.status || "").toUpperCase().replace(/[-\s]+/g, "");
            const isReserved = ["RESERVE", "CONFIRM", "WAITING", "BOOKED"].some(s => statusRaw.includes(s));
            const isCheckedIn = (["CHECKIN", "OCCUPIED", "CHECKEDIN", "INAC"].some(s => statusRaw.includes(s))) && !statusRaw.includes("OUT");
            const isCheckedOut = statusRaw.includes("OUT") || statusRaw.includes("CHECKEDOUT");

            let statusText = data.status || "N/A";
            if (isReserved) statusText = "Confirmed";
            else if (isCheckedIn) statusText = "Check-In";
            else if (isCheckedOut) statusText = "Check Out";

            const pillColor = isCheckedIn ? "#2ecc71" : (isReserved ? C.blue : C.red);
            const primaryRoom = String(data.room_number || "").split(',')[0].trim();
            const roomList = (data.checked_in_rooms_list || data.room_number || "").toString().split(",").map((r) => r.trim()).filter(Boolean);

            return (
              <Box sx={{ ...cardS, p: 1.4, mb: 1.2 }}>
                {/* Guest Name */}
                <Typography sx={{ color: C.label, fontSize: "11px", fontWeight: "600", mb: 0.2 }}>
                  Booking Guest Name
                </Typography>
                <Typography sx={{ fontSize: "16px", fontWeight: "700", color: "#ffffff", textTransform: "uppercase", letterSpacing: "0.3px", lineHeight: 1.1, mb: 1, textShadow: "0 0 8px rgba(79,168,255,0.35)" }}>
                  {parseInt(data.visit_count || data.reservation_details?.visit_count || 0) > 2 && "👑 "}
                  {data.booking_guest_name || data.reservation_details?.guest_name || data.guest_name || "N/A"}
                </Typography>

                {/* 3 Stats Row */}
                <Box sx={{ ...statBox, mt: 0 }}>
                  <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography sx={{ ...statL, mb: 0.3 }}>Room Status</Typography>
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.2, borderRadius: '12px', border: `1px solid ${pillColor}88`, background: `${pillColor}22` }}>
                      {isCheckedIn && <CheckCircle sx={{ fontSize: '14px', color: pillColor }} />}
                      <Typography sx={{ color: pillColor, fontSize: "12px", fontWeight: "700", lineHeight: 1.2, whiteSpace: "nowrap" }}>
                        {statusText}
                      </Typography>
                    </Box>
                  </Box>

                  {statDiv}

                  <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography sx={{ ...statL, mb: 0.3 }}>Room No</Typography>
                    <Typography sx={{ color: C.blue, fontSize: "17px", fontWeight: "700", lineHeight: 1 }}>
                      {isReserved ? " " : (String(data.room_number || "").split(',')[0])}
                    </Typography>
                  </Box>

                  {statDiv}

                  <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography sx={{ ...statL, mb: 0.3 }}>No of Persons</Typography>
                    <Typography sx={{ color: C.value, fontSize: "17px", fontWeight: "700", lineHeight: 1 }}>
                      {data.no_of_guests || data.check_in_details?.no_of_guests || data.reservation_details?.no_of_persons || data.no_of_persons || 1}
                    </Typography>
                  </Box>

                  {statDiv}

                  {/* Total Rooms: click to show the room list below */}
                  <Box
                    onClick={() => setShowRooms((s) => !s)}
                    title="Click to see rooms"
                    sx={{ flex: 1, textAlign: 'center', cursor: 'pointer', borderRadius: '6px', mx: 0.3, py: 0.2, background: showRooms ? 'rgba(79,168,255,0.18)' : 'transparent', '&:hover': { background: 'rgba(79,168,255,0.12)' } }}
                  >
                    <Typography sx={{ ...statL, mb: 0.3 }}>Total Rooms {showRooms ? "▴" : "▾"}</Typography>
                    <Typography sx={{ color: C.gold, fontSize: "17px", fontWeight: "700", lineHeight: 1 }}>
                      {roomList.length || " "}
                    </Typography>
                  </Box>
                </Box>

                {/* Total Rooms list (opens on click) */}
                {showRooms && roomList.length > 0 && (
                  <Box sx={{ mt: 1, px: 1.2, py: 0.8, borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(124,195,255,0.25)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.6 }}>
                    <Typography sx={{ color: C.label, fontSize: "11px", fontWeight: "600", mr: 0.4 }}>Total Rooms:</Typography>
                    {roomList.map((r, idx) => (
                      <Box key={idx} sx={{ px: 0.8, py: 0.1, borderRadius: '10px', fontSize: '12.5px', fontWeight: '700', color: r === primaryRoom ? C.red : '#ffffff', border: `1px solid ${r === primaryRoom ? C.red + '88' : 'rgba(124,195,255,0.3)'}`, background: r === primaryRoom ? `${C.red}22` : 'transparent' }}>
                        {r}
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            );
          })()}

          {/* 2. BOOKING DETAILS CARD */}
          <Box sx={{ ...cardS, mb: 1.2 }}>
            <Box sx={headBar}>
              <Typography sx={headTitle}><EventNote sx={{ fontSize: '16px', color: C.blue }} />Booking Details</Typography>
              <Typography sx={headUser}>
                Booking User : {(data.reserved_username || data.reserved_by || data.username || data.user_name || data.created_by || data.reservation_details?.reserved_username || localStorage.getItem("user_name") || "VAMSI").toUpperCase()}
              </Typography>
            </Box>
            <Box sx={{ p: 1.2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.2 }}>
                {/* Row 1 */}
                <Box>
                  <Typography sx={lbl}>Check-In Date / Time</Typography>
                  <Typography sx={val}>
                    {dayjs(data.reservation_details?.check_in_date || data.check_in_date).format("DD-MM-YYYY")} {formatT(data.reservation_details?.check_in_time || data.check_in_time)}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={lbl}>Check-Out Date / Time</Typography>
                  <Typography sx={val}>
                    {dayjs(data.reservation_details?.check_out_date || data.check_out_date).format("DD-MM-YYYY")} {formatT(data.reservation_details?.check_out_time || data.check_out_time)}
                  </Typography>
                </Box>

                {/* Row 2 */}
                <Box>
                  <Typography sx={lbl}>Company Name</Typography>
                  <Typography sx={val}>
                    {data.company_name || "WALKIN"}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={lbl}>Phone Number</Typography>
                  <Typography sx={val}>
                    {data.booking_phone_no || data.reservation_details?.phone_no || data.phone_no || "N/A"}
                  </Typography>
                </Box>

                {/* Row 3 */}
                <Box>
                  <Typography sx={lbl}>Booking ID</Typography>
                  <Typography sx={{ ...val, fontSize: '11px' }}>
                    {data.booking_id || "N/A"}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={lbl}>Food Plan</Typography>
                  <Typography sx={val}>
                    {data.food_plan || "EP"}
                  </Typography>
                </Box>

                {/* Row 4 */}
                <Box>
                  <Typography sx={lbl}>Room Type</Typography>
                  <Typography sx={val}>
                    {data.booking_type || "N/A"}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={lbl}>Booking Type</Typography>
                  <Typography sx={val}>
                    {data.room_type || "N/A"}
                  </Typography>
                </Box>
              </Box>

              {/* Inner 3 Column Summary Box */}
              <Box sx={statBox}>
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                  <Typography sx={statL}>No of Nights</Typography>
                  <Typography sx={statV}>
                    {data.reservation_details?.no_of_nights || data.no_of_nights || 1}
                  </Typography>
                </Box>
                {statDiv}
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                  <Typography sx={statL}>No of Rooms</Typography>
                  <Typography sx={statV}>
                    {data.reservation_details?.no_of_rooms || data.no_of_rooms || (data.rooms_count ?? 1)}
                  </Typography>
                </Box>
                {statDiv}
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                  <Typography sx={statL}>Persons</Typography>
                  <Typography sx={statV}>
                    {data.reservation_details?.no_of_persons || data.no_of_persons || data.no_of_guests || 1}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>

          {/* 3. CHECK-IN DETAILS CARD */}
          {(() => {
            const statusRaw = (data.status || "").toUpperCase().replace(/[-\s]+/g, "");
            const isReserved = ["RESERVE", "CONFIRM", "WAITING", "BOOKED"].some(s => statusRaw.includes(s));
            if (!isReserved) {
              return (
                <Box sx={{ ...cardS, mb: 1.2 }}>
                  <Box sx={headBar}>
                    <Typography sx={headTitle}><Login sx={{ fontSize: '16px', color: C.blue }} />Check-In Details</Typography>
                    <Typography sx={headUser}>
                      Check-In User : {(data.check_in_username || data.checkin_by || data.user_name || data.created_by || localStorage.getItem("user_name") || "BHAVANA").toUpperCase()}
                    </Typography>
                  </Box>
                  <Box sx={{ p: 1.2 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.2 }}>
                      <Box>
                        <Typography sx={lbl}>Ch-In Guest Name</Typography>
                        <Typography sx={val}>
                          {data.check_in_guest_name || data.guest_name || data.reservation_details?.guest_name || "N/A"}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography sx={lbl}>Ch-In Guest Phone No</Typography>
                        <Typography sx={val}>
                          {data.guest_phone_no || data.phone_no || "N/A"}
                        </Typography>
                      </Box>

                      {/* Ch-In date highlighted (cyan edge), as on mobile */}
                      <Box sx={{ borderLeft: '3px solid #00d7ff', background: 'linear-gradient(90deg, rgba(0,215,255,0.16) 0%, rgba(0,215,255,0.02) 100%)', borderRadius: '4px', pl: 0.8, py: 0.3 }}>
                        <Typography sx={lbl}>Ch-In Date / Time</Typography>
                        <Typography sx={{ ...val, color: C.red }}>
                          {dayjs(data.check_in_details?.original_check_in_date || data.original_check_in_date || data.check_in_date).format("DD-MM-YYYY")} {formatT(data.check_in_details?.original_check_in_time || data.original_check_in_time || data.check_in_time)}
                        </Typography>
                      </Box>
                      <Box sx={{ py: 0.3 }}>
                        <Typography sx={lbl}>Ch-Out Date / Time</Typography>
                        <Typography sx={val}>
                          {dayjs(data.check_in_details?.original_check_out_date || data.original_check_out_date || data.check_out_date).format("DD-MM-YYYY")}{" "}
                          {updatedOutTime
                            ? <span style={{ color: "#ffd700" }} title="Ch-Out Time Update">{formatT(updatedOutTime)}</span>
                            : formatT(data.check_in_details?.original_check_out_time || data.original_check_out_time || data.check_out_time)}
                        </Typography>
                      </Box>
                    </Box>

                    {/* Inner 4 Column Summary Box */}
                    <Box sx={statBox}>
                      <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography sx={statL}>Nights</Typography>
                        <Typography sx={statV}>
                          {data.check_in_details?.no_of_nights || data.no_of_nights || 1}
                        </Typography>
                      </Box>
                      {statDiv}
                      <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography sx={statL}>Rooms No</Typography>
                        <Typography sx={{ ...statV, color: C.blue }}>
                          {String(data.room_number || "").split(',')[0]}
                        </Typography>
                      </Box>
                      {statDiv}
                      <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography sx={statL}>Persons</Typography>
                        <Typography sx={statV}>
                          {data.check_in_details?.no_of_guests || data.no_of_persons || 1}
                        </Typography>
                      </Box>
                      {statDiv}
                      <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography sx={statL}>Child</Typography>
                        <Typography sx={statV}>
                          {data.check_in_details?.no_of_children || data.no_of_children || 0}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              );
            }
            return null;
          })()}

          {/* 4. FINANCIAL CARDS ROW */}
          <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
            {/* Additional Amount */}
            <Box sx={{ ...cardS, flex: 1 }}>
              <Box sx={{ ...headBar, justifyContent: 'center', py: 0.5 }}>
                <Typography sx={{ ...headTitle, fontSize: '12px', textTransform: 'none' }}>Additional Amount</Typography>
              </Box>
              <Box sx={{ p: 0.8, px: 1 }}>
                <Box sx={amtRow}>
                  <Typography sx={amtL}>Total Amount</Typography>
                  <Typography sx={amtV}>
                    {parseFloat(data.total_service_charges || 0).toFixed(2)}
                  </Typography>
                </Box>
                <Box sx={amtRow}>
                  <Typography sx={amtL}>Payment</Typography>
                  <Typography sx={amtV}>
                    {parseFloat(data.total_service_paid || 0).toFixed(2)}
                  </Typography>
                </Box>
                <Box sx={{ ...amtRow, mb: 0 }}>
                  <Typography sx={amtL}>Total Balance</Typography>
                  <Typography sx={{ ...amtV, color: C.red }}>
                    {parseFloat(data.total_service_balance || 0).toFixed(2)}
                  </Typography>
                </Box>
              </Box>
            </Box>

            {/* Gross Amount */}
            <Box sx={{ ...cardS, flex: 1 }}>
              {/* title a little to the left; on the right, one day's amount (gross / nights) in a small box */}
              <Box sx={{ ...headBar, justifyContent: 'space-between', py: 0.5, px: 1, gap: 0.5 }}>
                <Typography sx={{ ...headTitle, fontSize: '12px', textTransform: 'none', whiteSpace: 'nowrap' }}>Gross Amount</Typography>
                <Box sx={{ border: '1px solid rgba(64,170,230,0.6)', borderRadius: '4px', bgcolor: 'rgba(0,0,0,0.25)', px: 0.6, lineHeight: '16px', fontSize: '11px', fontWeight: 700, color: '#ffd54f', whiteSpace: 'nowrap' }}>
                  {(() => {
                    const gross = parseFloat(data.total_gross_amt ?? data.total_gross ?? data.gross_amount ?? 0) || 0;
                    const nights = Math.max(1, parseInt(data.check_in_details?.no_of_nights || data.no_of_nights || data.reservation_details?.no_of_nights || 1, 10) || 1);
                    return (gross / nights).toFixed(2);
                  })()}
                </Box>
              </Box>
              <Box sx={{ p: 0.8, px: 1 }}>
                <Box sx={amtRow}>
                  <Typography sx={amtL}>Total Amount</Typography>
                  <Typography sx={amtV}>
                    {parseFloat(data.total_gross_amt ?? data.total_gross ?? data.gross_amount ?? 0).toFixed(2)}
                  </Typography>
                </Box>
                <Box sx={amtRow}>
                  <Typography sx={amtL}>Payment / Credit</Typography>
                  <Typography sx={amtV}>
                    {parseFloat(data.advance_amt ?? data.advance ?? 0).toFixed(2)}
                  </Typography>
                </Box>
                <Box sx={{ ...amtRow, mb: 0 }}>
                  <Typography sx={amtL}>Total Balance</Typography>
                  <Typography sx={{ ...amtV, color: C.red }}>
                    {parseFloat(data.balance_amt ?? data.balance ?? 0).toFixed(2)}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>

          {/* 5. BUTTONS */}
          <Box>
            {(() => {
              const status = (data.status || "").toUpperCase().replace(/[-\s]+/g, "");
              const isReserved = ["RESERVE", "CONFIRM", "WAITING", "BOOKED"].some(s => status.includes(s));
              const isCheckedIn = !isReserved && ["CHECKIN", "OCCUPIED", "CHECKEDIN", "INAC"].some(s => status.includes(s));
              const targetId = data.check_in_details?.id || data.check_in_id || data.id || data.reservation_id;
              const userRole = (localStorage.getItem('role') || '').toLowerCase();
              const isUser = userRole === 'user';
              const moreTxt = { fontSize: '10.5px', whiteSpace: 'normal', lineHeight: 1.15 };

              if (isReserved) {
                return (
                  // Update (wide) + Close beside it
                  <Box sx={{ display: 'grid', gridTemplateColumns: '3fr 1fr', columnGap: 0.7, width: '100%', '& > *': { minWidth: '0 !important' } }}>
                    <FrutigerButton color="#00be0d" textSx={{ fontSize: '12px' }}
                      onClick={() => { if (onEdit) onEdit(data); else navigate("/reservation-form", { state: { initialData: data } }); onClose(); }}>UPDATE</FrutigerButton>
                    <FrutigerButton color="#ff0000" textSx={{ fontSize: '12px' }} onClick={onClose}>Close</FrutigerButton>
                  </Box>
                );
              } else if (isCheckedIn) {
                return (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.9 }}>
                    {/* Row 1: 4 buttons; Row 2: More (under the first 3) + Close (under Check Out, same width) — one grid so they line up */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, auto)', columnGap: 0.7, rowGap: 0.9, width: '100%', '& > *': { minWidth: '0 !important' } }}>
                      <FrutigerButton color="#ffc400"
                        onClick={() => { navigate("/room-advance", { state: { room_number: data.room_number, roomData: data } }); onClose(); }}
                        >Advance</FrutigerButton>
                      <FrutigerButton color="#e0217a"
                        onClick={() => { navigate("/additional-services", { state: { room_number: data.room_number, roomData: data } }); onClose(); }}
                        >Addi..Services</FrutigerButton>
                      <FrutigerButton color="#1e88e5"
                        onClick={() => { if (targetId) navigate(`/checkin-update/${targetId}`, { state: { room_number: data.room_number, booking_id: data.booking_id || data.check_in_details?.booking_id, check_in_id: data.check_in_details?.id || data.check_in_id, guest_name: data.check_in_guest_name || data.booking_guest_name || data.guest_name } }); onClose(); }}
                        >Chk In Update</FrutigerButton>
                      <FrutigerButton color="#00be0d"
                        onClick={() => { if (targetId) navigate(`/checkout-form/${targetId}`); onClose(); }}
                        >Check Out</FrutigerButton>

                      {/* Row 2: "More" toggles the extra buttons below; Close beside it */}
                      <FrutigerButton color="#8fa3b0" sx={{ gridColumn: 'span 3' }} textSx={{ fontSize: '12px' }}
                        onClick={() => setShowMore((s) => !s)}>
                        {showMore ? "More ▴" : "More ▾"}
                      </FrutigerButton>
                      <FrutigerButton color="#ff0000" onClick={onClose}>Close</FrutigerButton>
                    </Box>
                    {showMore && (
                    <Box ref={moreRef} sx={{ display: 'flex', gap: 0.6, width: '100%', scrollMarginBottom: '12px' }}>
                      {!isUser && (
                        <FrutigerButton color="#8fa3b0" textSx={moreTxt}
                          onClick={() => { if (targetId) { navigate(`/mistake-shift/${targetId}`, { state: { old_room_number: data.room_number } }); onClose(); } }}
                          >Mistake Shift</FrutigerButton>
                      )}
                      {!isUser && (
                        <FrutigerButton color="#8fa3b0" textSx={moreTxt}
                          onClick={() => { if (targetId) { navigate(`/mistake-guest/${targetId}`, { state: { room_number: data.room_number } }); onClose(); } }}
                          >Mistake Guest</FrutigerButton>
                      )}
                      {!isUser && (
                        <FrutigerButton color="#8fa3b0" textSx={moreTxt} disabled={removing}
                          onClick={() => handleRemoveCheckin(targetId, data.room_number)}>Remove Chk In</FrutigerButton>
                      )}
                      <FrutigerButton color="#00d6b8" textSx={moreTxt} onClick={() => setBevOpen(true)}>Beverages</FrutigerButton>
                      <FrutigerButton color="#7e00ff" textSx={moreTxt} onClick={() => setItemsOpen(true)}>Room Items</FrutigerButton>
                    </Box>
                    )}
                    <RoomItemsModal
                      open={itemsOpen}
                      onClose={() => setItemsOpen(false)}
                      roomNumber={data.room_number || data.check_in_details?.room_number}
                      guestName={data.check_in_guest_name || data.check_in_details?.check_in_guest_name || data.booking_guest_name || data.guest_name}
                      checkInId={data.check_in_details?.id || data.check_in_id}
                    />
                    <BeveragesModal
                      open={bevOpen}
                      onClose={() => setBevOpen(false)}
                      roomNumber={data.room_number || data.check_in_details?.room_number}
                      guestName={data.check_in_guest_name || data.check_in_details?.check_in_guest_name || data.booking_guest_name || data.guest_name}
                      checkInId={data.check_in_details?.id || data.check_in_id}
                    />
                  </Box>
                );
              }
              return (
                <FrutigerButton color="#ff0000" sx={{ width: '100%' }} textSx={{ fontSize: '12px' }} onClick={onClose}>Close</FrutigerButton>
              );
            })()}
          </Box>

        </Box>
      )}
    </Drawer>
    </>
  );
}
