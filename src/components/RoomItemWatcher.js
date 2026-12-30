import { useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import API from "../API/API";
import RoomItemPopup from "./RoomItemPopup";

const api = new API();
const SHOWN_KEY = "roomItemReminderShown"; // { "<item id>|<window start>": last popup number shown }

// Runs on every page (MasterLayout). Master: Masters > Room Items (FROM TIME, DUE TIME, COUNT).
// Every day inside FROM -> DUE, if that item is still with any room, the popup comes COUNT times:
// popup n (0..COUNT-1) is due at FROM + n * ((DUE - FROM) / COUNT).
export default function RoomItemWatcher() {
  const [popupItems, setPopupItems] = useState([]);
  const due = useRef({ items: [], offset: 0 }); // offset = server clock - this PC clock

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!localStorage.getItem("token")) return;
      api.get("api/room-items/reminder-due", null, true)
        .then((res) => {
          const d = res?.data || {};
          if (!alive) return;
          due.current = { items: d.items || [], offset: d.now ? dayjs(d.now).valueOf() - Date.now() : 0 };
          // keep the open popup up to date: returned items leave it, an item with nothing pending leaves it
          const live = new Map(due.current.items.map((it) => [it.id, it]));
          setPopupItems((prev) => (prev.length ? prev.filter((it) => live.has(it.id)).map((it) => live.get(it.id)) : prev));
          check();
        })
        .catch(() => {});
    };

    const check = () => {
      const { items, offset } = due.current;
      if (!items.length) return;
      const now = Date.now() + offset;
      let shown = {};
      try { shown = JSON.parse(localStorage.getItem(SHOWN_KEY) || "{}") || {}; } catch (e) { shown = {}; }
      const fresh = [];
      items.forEach((it) => {
        const start = dayjs(it.start).valueOf();
        const end = dayjs(it.end).valueOf();
        const count = Math.max(1, Number(it.count) || 1);
        const elapsed = now - start;
        if (elapsed < 0 || now >= end) return;
        const n = Math.floor(elapsed / ((end - start) / count));
        if (n >= count) return;
        const key = `${it.id}|${it.start}`;
        if (shown[key] === undefined || shown[key] < n) {
          shown[key] = n;
          fresh.push(it);
        }
      });
      if (!fresh.length) return;
      const liveKeys = new Set(items.map((it) => `${it.id}|${it.start}`));
      Object.keys(shown).forEach((k) => { if (!liveKeys.has(k)) delete shown[k]; });
      localStorage.setItem(SHOWN_KEY, JSON.stringify(shown));
      setPopupItems((prev) => {
        const ids = new Set(prev.map((it) => it.id));
        return [...prev, ...fresh.filter((it) => !ids.has(it.id))];
      });
    };

    load();
    const poll = setInterval(load, 30000); // pending list every 30 seconds
    const tick = setInterval(check, 2000); // popup times checked every 2 seconds
    window.addEventListener("room-items-changed", load);
    return () => { alive = false; clearInterval(poll); clearInterval(tick); window.removeEventListener("room-items-changed", load); };
  }, []);

  // RETURNED in the popup: that room leaves the list; an item with no rooms left leaves too
  const onReturned = (issueId) => setPopupItems((prev) => prev
    .map((it) => ({ ...it, issues: (it.issues || []).filter((r) => r.id !== issueId) }))
    .filter((it) => it.issues.length > 0));

  return <RoomItemPopup open={popupItems.length > 0} items={popupItems} onClose={() => setPopupItems([])} onReturned={onReturned} />;
}
