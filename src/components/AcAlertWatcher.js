import { useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import API from "../API/API";
import AcOffPopup from "./AcOffPopup";

const api = new API();
const SHOWN_KEY = "acAlertShown"; // { "<checkin id>|<checkout_at>": last popup number shown }

// Runs on every page (MasterLayout). Master: Masters > AC OFF ALERT (TIME + COUNT).
// A room past its check-out time and still checked in gets the popup COUNT times inside TIME:
// popup n (0..COUNT-1) is due at check-out + n * (TIME / COUNT).
export default function AcAlertWatcher() {
  const [popupRooms, setPopupRooms] = useState([]);
  const due = useRef({ rooms: [], minutes: 10, count: 1, offset: 0 }); // offset = server clock - this PC clock

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!localStorage.getItem("token")) return;
      api.get("api/ac-alert/due", null, true)
        .then((res) => {
          const d = res?.data || {};
          if (!alive) return;
          due.current = {
            rooms: d.enabled ? (d.rooms || []) : [],
            minutes: Number(d.minutes) || 10,
            count: Number(d.count) || 1,
            offset: d.now ? dayjs(d.now).valueOf() - Date.now() : 0,
          };
          // a room checked out (or alert switched off) leaves the open popup at once
          const liveIds = new Set(due.current.rooms.map((r) => r.id));
          setPopupRooms((prev) => (prev.some((r) => !liveIds.has(r.id)) ? prev.filter((r) => liveIds.has(r.id)) : prev));
          check();
        })
        .catch(() => {});
    };

    const check = () => {
      const { rooms, minutes, count, offset } = due.current;
      if (!rooms.length) return;
      const now = Date.now() + offset;
      const gapMs = (minutes * 60000) / count;
      let shown = {};
      try { shown = JSON.parse(localStorage.getItem(SHOWN_KEY) || "{}") || {}; } catch (e) { shown = {}; }
      const fresh = [];
      rooms.forEach((r) => {
        const elapsed = now - dayjs(r.checkout_at).valueOf();
        if (elapsed < 0) return;
        const n = Math.floor(elapsed / gapMs);
        if (n >= count) return;
        const key = `${r.id}|${r.checkout_at}`;
        if (shown[key] === undefined || shown[key] < n) {
          shown[key] = n;
          fresh.push(r);
        }
      });
      if (!fresh.length) return;
      // keep the list small: drop marks of rooms no longer in the window
      const live = new Set(rooms.map((r) => `${r.id}|${r.checkout_at}`));
      Object.keys(shown).forEach((k) => { if (!live.has(k)) delete shown[k]; });
      localStorage.setItem(SHOWN_KEY, JSON.stringify(shown));
      setPopupRooms((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        return [...prev, ...fresh.filter((r) => !ids.has(r.id))];
      });
    };

    load();
    const poll = setInterval(load, 30000); // rooms list every 30 seconds (includes rooms due in the next 5 min)
    const tick = setInterval(check, 2000); // popup times checked every 2 seconds
    window.addEventListener("ac-alert-changed", load);
    return () => { alive = false; clearInterval(poll); clearInterval(tick); window.removeEventListener("ac-alert-changed", load); };
  }, []);

  return <AcOffPopup open={popupRooms.length > 0} rooms={popupRooms} onClose={() => setPopupRooms([])} />;
}
