import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, Box, Button, CircularProgress } from "@mui/material";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import DownloadIcon from "@mui/icons-material/Download";
import html2canvas from "html2canvas";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { getImageUrl } from "../../utils/getImageUrl";
import { bookingAmounts } from "../../utils/reservationStatus";
import { phonePopBtn } from "../../pages/mobile/mobileButton";

const api = new API();

const SLIP_WIDTH = 460;
const EMPTY_HOTEL = { name: "", addressLines: [], logo: "" };

const SLIP_NOTE = [
  "No Cancellation Booking, Advance Amount Non Refundable",
  "Booking Before Check-in You Have to Pay the Balance Amount",
];

// html2canvas can only draw the logo if it is inlined as a data URL. Resolves "" when the
// image cannot be read (e.g. the storage server sends no CORS headers).
const toDataUrl = (url) => new Promise((resolve) => {
  if (!url) return resolve("");
  fetch(url, { mode: "cors" }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.blob();
  }).then((blob) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => resolve("");
    reader.readAsDataURL(blob);
  }).catch(() => resolve(""));
});

// Same-origin copy of the hotel master logo (public/hotel-logo.jpg). The API's /storage has no
// CORS headers, so this copy is what gets drawn into the downloaded / WhatsApp image.
// Replace that file whenever the logo is changed in the hotel master.
const LOCAL_LOGO = `${process.env.PUBLIC_URL || ""}/hotel-logo.jpg`;

const loadLogo = async (remoteUrl) =>
  (await toDataUrl(remoteUrl)) || (await toDataUrl(LOCAL_LOGO)) || remoteUrl;

// Same logo / address source and line-splitting as the invoice print (InvoiceModification)
const toAddressLines = (h) => {
  if (h.address) return h.address.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lines = [];
  if (h.city) lines.push(h.city);
  if (h.state) lines.push(h.state);
  if (h.phone || h.contact) lines.push(`Ph: ${h.phone || h.contact}`);
  if (h.email) lines.push(`Email: ${h.email}`);
  return lines;
};

// Hotel details are the same for every slip, fetch once per session
let hotelPromise = null;
const loadHotel = () => {
  if (!hotelPromise) {
    hotelPromise = api.get("api/hotels")
      .then(async (res) => {
        const list = res?.data?.data || res?.data || [];
        const first = (Array.isArray(list) ? list[0] : list) || {};
        return {
          name: (first.name || "").toUpperCase(),
          phone: first.phone || first.contact || "",
          addressLines: toAddressLines(first),
          logo: first.logo ? await loadLogo(getImageUrl(first.logo)) : "",
        };
      })
      .catch(() => {
        hotelPromise = null;
        return EMPTY_HOTEL;
      });
  }
  return hotelPromise;
};

const fmtDate = (d) => (d && dayjs(d).isValid() ? dayjs(d).format("DD-MM-YYYY") : "-");
const fmtTime = (t) => {
  if (!t) return "";
  const parsed = dayjs(`2000-01-01 ${t}`);
  return parsed.isValid() ? parsed.format("h:mm A") : t;
};
const amount = (v) => parseFloat(v || 0).toFixed(2);

const toWhatsAppNumber = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const buildSlipFields = (row) => {
  const { total, advance, credit, balance } = bookingAmounts(row);
  const child = row.no_of_child ?? row.no_of_children;
  return {
    id: row.id || row.reservation_id,
    bookingId: row.booking_id || "",
    guest: row.guest_name || "-",
    mobile: row.phone_no || row.mobile_no || "-",
    bookingDate: row.created_at ? dayjs(row.created_at).format("DD-MM-YYYY") : "-",
    bookingTime: row.created_at ? dayjs(row.created_at).format("h:mm A") : "",
    checkInDate: fmtDate(row.check_in_date),
    checkInTime: fmtTime(row.check_in_time),
    checkOutDate: fmtDate(row.check_out_date),
    checkOutTime: fmtTime(row.check_out_time),
    nights: row.no_of_nights || "-",
    // The reservation form labels `room_type` as "Booking Type" and `booking_type` as "Room Type"
    bookingType: row.room_type || "-",
    roomType: row.booking_type || "-",
    foodPlan: row.food_plan || "-",
    noOfRooms: row.no_of_rooms || row.rooms_summary?.length || "-",
    persons: row.no_of_persons || "-",
    child: child !== undefined && child !== null && child !== "" ? child : 0,
    payMode: (!row.booking_checked_in && row.pay_mode) || "",
    remark: row.remark || "",
    total,
    advance,
    credit,
    balance,
  };
};

const s = {
  band: {
    background: "#7b8cc4", color: "#fff", fontSize: "18px", fontWeight: 700, padding: "6px 24px",
    borderTop: "3px solid #5b6ea8",
  },
  label: { color: "#6b7280", fontSize: "15px", padding: "6px 6px 6px 0", width: "45%", textAlign: "right", whiteSpace: "nowrap" },
  value: { color: "#111827", fontSize: "16px", padding: "6px 0" },
  amtLabel: { color: "#111827", fontSize: "17px", padding: "3px 12px 3px 0", textAlign: "right" },
  amtValue: { color: "#111827", fontSize: "18px", fontWeight: 700, padding: "3px 0", textAlign: "right", minWidth: "90px" },
  pinkLine: { borderTop: "2px solid #e8437a" },
};

const Row = ({ label, value, extra }) => (
  <tr>
    <td style={s.label}>{label} :</td>
    <td style={s.value}>
      {value}
      {extra && <span style={{ display: "inline-block", minWidth: "80px", textAlign: "right", marginLeft: "18px" }}>{extra}</span>}
    </td>
  </tr>
);

export default function ReservationSlipDialog({ open, row, onClose }) {
  const [cardEl, setCardEl] = useState(null);
  const [hotel, setHotel] = useState(EMPTY_HOTEL);
  const [imageBlob, setImageBlob] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fit, setFit] = useState({ scale: 1, w: SLIP_WIDTH, h: 0 });

  useEffect(() => {
    loadHotel().then(setHotel);
  }, []);

  // Scale the slip down so the whole thing fits on screen without scrolling
  useEffect(() => {
    if (!cardEl) return;
    const recalc = () => {
      const w = cardEl.offsetWidth;
      const h = cardEl.offsetHeight;
      // dialog margins + padding, and the button row under the slip
      const availH = window.innerHeight - 64 - 32 - 56;
      const availW = window.innerWidth - 64 - 32;
      setFit({ w, h, scale: Math.min(1, availH / h, availW / w) });
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(cardEl);
    window.addEventListener("resize", recalc);
    return () => { ro.disconnect(); window.removeEventListener("resize", recalc); };
  }, [cardEl]);

  // Pre-render the image as soon as the slip is visible so the share click stays instant
  // (navigator.share needs to run close to the user's click).
  useEffect(() => {
    setImageBlob(null);
    if (!open || !row || !cardEl) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const blob = await renderImage();
        if (!cancelled) setImageBlob(blob);
      } catch (e) {
        console.error("Slip render failed", e);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, row, hotel, cardEl]);

  if (!row) return null;

  const f = buildSlipFields(row);
  const fileName = `Reservation_${f.bookingId || f.id}.png`;

  async function renderImage() {
    if (!cardEl) throw new Error("Slip not mounted");
    const canvas = await html2canvas(cardEl, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      // Capture at full size, not the on-screen scaled-down preview
      onclone: (doc) => {
        const frame = doc.querySelector("[data-slip-frame]");
        const scaler = doc.querySelector("[data-slip-scaler]");
        if (frame) { frame.style.overflow = "visible"; frame.style.width = "auto"; frame.style.height = "auto"; }
        if (scaler) scaler.style.transform = "none";
        // Logo could not be inlined (no CORS on storage) -> print the hotel name instead of a blank gap
        const logo = doc.querySelector("[data-slip-logo]");
        if (logo && !logo.getAttribute("src").startsWith("data:")) {
          const name = doc.createElement("div");
          name.textContent = hotel.name;
          name.style.cssText = "font-size:24px;font-weight:800;color:#4b5563;line-height:1.1;";
          logo.replaceWith(name);
        }
      },
    });
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  const getBlob = async () => imageBlob || (await renderImage());

  const downloadBlob = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await getBlob();
      if (!blob) throw new Error("Empty image");
      downloadBlob(blob);
      toast.success(`Slip downloaded: ${fileName} (see your Downloads folder)`);
    } catch (e) {
      console.error("Slip download failed", e);
      toast.error("Could not create the slip image");
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsApp = async () => {
    setBusy(true);
    let blob;
    try {
      blob = await getBlob();
      if (!blob) throw new Error("Empty image");
    } catch (e) {
      console.error("Slip render failed", e);
      toast.error("Could not create the slip image");
      setBusy(false);
      return;
    }
    // Release the buttons before any share UI opens; a share sheet that never answers
    // (Windows desktop / server) must not leave Download disabled
    setBusy(false);

    // Only the slip image is shared, no text message. Phones: share sheet with the image -> WhatsApp.
    // (Passing text alongside makes WhatsApp on Android send just the text.)
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const file = new File([blob], fileName, { type: "image/png" });
    if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    // Desktop: browsers cannot attach a file to a WhatsApp chat, so copy the image to the
    // clipboard (download it if copying is blocked) and open the guest's chat with no text
    let copied = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
        copied = true;
      }
    } catch (_) { /* clipboard not permitted */ }
    if (!copied) downloadBlob(blob);

    const phone = toWhatsAppNumber(f.mobile);
    window.open(`https://wa.me/${phone}`, "_blank");
    toast.info(copied
      ? "Slip image copied. In the WhatsApp chat press Ctrl+V, then Send."
      : "Slip image downloaded. Attach it in the WhatsApp chat and Send.", { autoClose: 8000 });
  };

  const btnSx = { fontSize: "11px", fontWeight: "bold", whiteSpace: "nowrap", flex: 1 };
  // popup buttons: on the phone the mobile pages' glass button, on the web their own style
  const popBtn = (color, webSx) => (window.innerWidth <= 900 ? phonePopBtn(color) : webSx);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      PaperProps={{ sx: { bgcolor: "#0b1120", border: "1px solid #1c2b4d", borderRadius: "10px", overflow: "hidden" } }}
    >
      <DialogContent sx={{ p: 2, overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5 }}>
        {/* ── Slip preview, scaled to fit; the image is captured at full size ── */}
        <div data-slip-frame style={{ width: fit.w * fit.scale, height: fit.h * fit.scale, overflow: "hidden", flexShrink: 0 }}>
          <div data-slip-scaler style={{ width: fit.w, transform: `scale(${fit.scale})`, transformOrigin: "top left" }}>
            <div
              ref={setCardEl}
              style={{
                width: `${SLIP_WIDTH}px`, background: "#ffffff", border: "1px solid #9ca3af",
                fontFamily: "Roboto, Helvetica, Arial, sans-serif", boxSizing: "border-box",
              }}
            >
              {/* Hotel header: logo left, address right (same source as the invoice) */}
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 12px 12px 18px" }}>
                <div style={{ width: "42%", flexShrink: 0 }}>
                  {hotel.logo
                    ? <img data-slip-logo src={hotel.logo} alt={hotel.name} style={{ maxWidth: "100%", maxHeight: "75px", objectFit: "contain", display: "block" }} />
                    : <div style={{ fontSize: "24px", fontWeight: 800, color: "#4b5563", lineHeight: 1.1 }}>{hotel.name}</div>}
                </div>
                <div style={{ flex: 1, fontSize: "11.5px", color: "#4b5563", lineHeight: 1.5, wordBreak: "break-word" }}>
                  {hotel.addressLines.map((l, i) => <div key={i}>{l}</div>)}
                </div>
              </div>

              <div style={s.band}>Reservation Booking Details</div>

              <table style={{ width: "100%", borderCollapse: "collapse", margin: "8px 0 10px" }}>
                <tbody>
                  <Row label="Guest Name" value={f.guest} />
                  <Row label="Phone No" value={f.mobile} />
                  <Row label="Booking Date / Time" value={f.bookingDate} extra={f.bookingTime} />
                  <Row label="Check In Dt / Time" value={f.checkInDate} extra={f.checkInTime} />
                  <Row label="Check Out Dt / Time" value={f.checkOutDate} extra={f.checkOutTime} />
                  <Row label="No of Nights" value={f.nights} />
                  <Row label="Booking Type" value={f.bookingType} />
                  <Row label="Room Type" value={f.roomType} />
                  <Row label="Food Plan" value={f.foodPlan} />
                  <Row label="No of Rooms" value={f.noOfRooms} />
                  <Row label="No of Persons" value={f.persons} />
                  <Row label="No of Child" value={f.child} />
                </tbody>
              </table>

              <div style={s.band}>Payment Details</div>
              <table style={{ margin: "14px 56px 16px auto", borderCollapse: "collapse" }}>
                <tbody>
                  <tr><td style={s.amtLabel}>Total Gross Amount :</td><td style={s.amtValue}>{amount(f.total)}</td></tr>
                  <tr><td style={s.amtLabel}>Advance Paid{f.payMode ? ` (${f.payMode})` : ""} :</td><td style={s.amtValue}>{amount(f.advance)}</td></tr>
                  {f.credit > 0 && <tr><td style={s.amtLabel}>Company Credit :</td><td style={s.amtValue}>{amount(f.credit)}</td></tr>}
                  <tr><td style={s.amtLabel}>Total Balance :</td><td style={s.amtValue}>{amount(f.balance)}</td></tr>
                </tbody>
              </table>

              <div style={{ ...s.pinkLine, padding: "10px 14px", minHeight: "90px", fontSize: "13px", color: "#111827", boxSizing: "border-box" }}>
                <div style={{ fontWeight: 600 }}>Remarks:</div>
                {f.remark && <div style={{ marginTop: "4px" }}>{f.remark}</div>}
              </div>

              <div style={{ ...s.pinkLine, padding: "10px 14px 12px", fontSize: "13px", color: "#111827", lineHeight: 1.45 }}>
                <div style={{ fontWeight: 600 }}>Note:</div>
                {SLIP_NOTE.map((l) => <div key={l}>{l}</div>)}
              </div>
            </div>
          </div>
        </div>

        {/* ── Actions (not part of the image) ── */}
        <Box sx={{ display: "flex", gap: 1, width: fit.w * fit.scale, minWidth: 260 }}>
          <Button
            variant="contained"
            startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <WhatsAppIcon />}
            disabled={busy}
            onClick={handleWhatsApp}
            sx={popBtn('#00be0d', { ...btnSx, bgcolor: "#25D366", "&:hover": { bgcolor: "#1ebe5b" } })}
          >
            WhatsApp
          </Button>
          <Button variant="contained" startIcon={<DownloadIcon />} disabled={busy} onClick={handleDownload} sx={popBtn('#df27ff', { ...btnSx, bgcolor: "#2563eb" })}>
            Download
          </Button>
          <Button variant="contained" onClick={onClose} sx={popBtn('#ff0000', { ...btnSx, bgcolor: "#008080" })}>
            Close
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
