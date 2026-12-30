import React, { useState } from "react";
import html2canvas from "html2canvas";
import { toast } from "react-toastify";
import { buttonCss } from "./mobileButton";

// Phone invoice preview (Invoice Modification -> Print & Download PDF):
// the invoice is drawn at its print width and scaled down to fit the phone (no scrolling sideways,
// same alignment as the printed invoice), with Close / Download PDF / WhatsApp buttons.
const INV_W = 600;

const FIT = `
  <style>
    html, body { overflow: hidden !important; }
    body { width: ${INV_W}px !important; transform-origin: top left; }
  </style>
  <script>
    (function () {
      function fit() {
        var b = document.body;
        var s = Math.min(1, document.documentElement.clientWidth / ${INV_W});
        b.style.transform = 'scale(' + s + ')';
        var h = Math.ceil(b.getBoundingClientRect().height);
        document.documentElement.style.height = h + 'px';
        b.setAttribute('data-fit-height', h);
      }
      window.addEventListener('load', fit);
      window.addEventListener('resize', fit);
      fit();
    })();
  </script>`;

const CSS = `.mip-btn { flex: 1; padding: 0 2px; white-space: nowrap; } ${buttonCss('.mip-btn')}`;

// invoice HTML -> PNG blob (drawn off screen at the print width)
const invoiceImage = async (html) => {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${INV_W}px;height:1000px;border:0;`;
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    doc.open(); doc.write(html); doc.close();
    await new Promise((resolve) => {
      const imgs = Array.from(doc.images).filter((img) => !img.complete);
      if (!imgs.length) return resolve();
      let left = imgs.length;
      imgs.forEach((img) => { img.onload = img.onerror = () => { if (--left === 0) resolve(); }; });
    });
    const canvas = await html2canvas(doc.body, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false, windowWidth: INV_W });
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  } finally {
    frame.remove();
  }
};

export default function MobileInvoicePreview({ html, invoiceNo, phone, onClose, onDownload }) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [waBusy, setWaBusy] = useState(false);
  if (!html) return null;

  const doPdf = async () => {
    setPdfBusy(true);
    try { await onDownload(); } finally { setPdfBusy(false); }
  };

  // phone: share sheet with the invoice image -> WhatsApp; otherwise download it + open the guest's chat
  const doWhatsApp = async () => {
    setWaBusy(true);
    try {
      const blob = await invoiceImage(html);
      if (!blob) throw new Error("Empty image");
      const fileName = `Invoice_${String(invoiceNo || "invoice").replace(/[^\w-]+/g, "_")}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; }
        catch (err) { if (err?.name === "AbortError") return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      const digits = String(phone || "").replace(/\D/g, "");
      const num = digits.length === 10 ? `91${digits}` : digits;
      window.open(num ? `https://wa.me/${num}` : "https://web.whatsapp.com/", "_blank");
      toast.info("Invoice image downloaded. Attach it in the WhatsApp chat and Send.", { autoClose: 8000 });
    } catch (e) {
      console.error(e);
      toast.error("Could not create the invoice image");
    } finally {
      setWaBusy(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 99999 }}>
      <style>{CSS}</style>
      <div style={{ width: "96vw", maxHeight: "96vh", background: "#3a3a3a", borderRadius: 4, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ background: "#ffffff", overflowY: "auto", flex: "1 1 auto" }}>
          <iframe title="Invoice" srcDoc={html.replace("</body>", `${FIT}</body>`)} scrolling="no"
            onLoad={(e) => {
              const f = e.currentTarget;
              const size = () => {
                try {
                  const h = parseInt(f.contentDocument.body.getAttribute("data-fit-height"), 10);
                  if (h > 0) f.style.height = `${h}px`;
                } catch (_) { /* ignore */ }
              };
              size();
              setTimeout(size, 200);
            }}
            style={{ width: "100%", height: "70vh", border: 0, display: "block", background: "#fff" }} />
        </div>
        <div style={{ display: "flex", gap: 8, padding: 10, background: "#3a3a3a" }}>
          <button className="mip-btn" style={{ "--bc": "#ff0000" }} onClick={onClose}>Close</button>
          <button className="mip-btn" style={{ "--bc": "#df27ff" }} disabled={pdfBusy} onClick={doPdf}>{pdfBusy ? "Wait..." : "Download PDF"}</button>
          <button className="mip-btn" style={{ "--bc": "#00be0d" }} disabled={waBusy} onClick={doWhatsApp}>{waBusy ? "Wait..." : "WhatsApp"}</button>
        </div>
      </div>
    </div>
  );
}
