import React from "react";
import {
  Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress
} from "@mui/material";
import dayjs from "dayjs";
import { getStatusMeta, bookingAmounts } from "../../utils/reservationStatus";

const tableHeaderStyle = {
  bgcolor: "#0b1120",
  color: "#00d7d7",
  fontSize: "11px",
  fontWeight: "bold",
  border: "1px solid #1c2b4d",
  textAlign: "center",
  whiteSpace: "nowrap",
  py: 1,
  px: 2
};

const cellStyle = {
  color: "#fff",
  fontSize: "11px",
  fontWeight: "500",
  border: "1px solid #1c2b4d",
  textAlign: "left",
  whiteSpace: "nowrap",
  py: 0.5,
};

const rowId = (row) => row.id || row.reservation_id;

// Status filter chips with counts. "ALL" is the default so no selection is needed.
export function StatusChips({ rows, value, onChange }) {
  const counts = rows.reduce((acc, r) => {
    const label = getStatusMeta(r.status).label;
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});

  const chips = [{ label: "ALL", count: rows.length, color: "#00d7d7" }].concat(
    Object.keys(counts).map((label) => ({ label, count: counts[label], color: getStatusMeta(label).color }))
  );

  return (
    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
      {chips.map((c) => {
        const active = value === c.label;
        return (
          <Box
            key={c.label}
            onClick={() => onChange(c.label)}
            sx={{
              cursor: "pointer",
              px: 1.2,
              py: 0.4,
              borderRadius: "12px",
              fontSize: "11px",
              fontWeight: "bold",
              border: `1px solid ${c.color}`,
              color: active ? "#fff" : c.color,
              bgcolor: active ? c.color : "transparent",
              userSelect: "none",
            }}
          >
            {c.label} ({c.count})
          </Box>
        );
      })}
    </Box>
  );
}

export const filterByStatusLabel = (rows, label) =>
  label === "ALL" ? rows : rows.filter((r) => getStatusMeta(r.status).label === label);

export default function ReservationTable({ rows, loading, selectedId, onRowClick, emptyText, maxHeight }) {
  return (
    <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
      <TableContainer sx={{
        maxHeight: maxHeight || "calc(100vh - 220px)",
        '&::-webkit-scrollbar': { height: '8px', width: '8px' },
        '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
        '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
        overflowX: "auto"
      }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={tableHeaderStyle}>S.No</TableCell>
              <TableCell sx={tableHeaderStyle}>ID</TableCell>
              <TableCell sx={tableHeaderStyle}>Booking ID</TableCell>
              <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
              <TableCell sx={tableHeaderStyle}>Mobile No</TableCell>
              <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
              <TableCell sx={tableHeaderStyle}>Check In</TableCell>
              <TableCell sx={tableHeaderStyle}>Check Out</TableCell>
              <TableCell sx={tableHeaderStyle}>Room Type</TableCell>
              <TableCell sx={tableHeaderStyle}>Rooms</TableCell>
              <TableCell sx={tableHeaderStyle}>Reserved By</TableCell>
              <TableCell sx={tableHeaderStyle}>Total Amount</TableCell>
              <TableCell sx={tableHeaderStyle}>Advance</TableCell>
              <TableCell sx={tableHeaderStyle}>Balance</TableCell>
              <TableCell sx={tableHeaderStyle}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={15} align="center" sx={{ py: 3, border: "none" }}>
                  <CircularProgress size={24} sx={{ color: "#00d7d7" }} />
                </TableCell>
              </TableRow>
            )}
            {!loading && rows.map((row, index) => {
              const meta = getStatusMeta(row.status);
              const amt = bookingAmounts(row);
              const selected = selectedId !== null && selectedId === rowId(row);
              return (
                <TableRow
                  key={rowId(row) || index}
                  hover
                  onClick={() => onRowClick(row)}
                  sx={{
                    '& td': { transition: 'background 0.25s ease' },
                    '&:hover td': { bgcolor: 'rgba(255, 0, 0, 0.15)' },
                    ...(selected ? {
                      '& td': {
                        bgcolor: '#FF4D4D !important',
                        color: '#FFFFFF !important',
                        fontWeight: 'bold',
                      },
                    } : {}),
                    cursor: 'pointer',
                  }}
                >
                  <TableCell sx={cellStyle}>{index + 1}</TableCell>
                  <TableCell sx={cellStyle}>{rowId(row)}</TableCell>
                  <TableCell sx={cellStyle}>{row.booking_id || "-"}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold' }}>{row.guest_name}</TableCell>
                  <TableCell sx={cellStyle}>{row.mobile_no || row.phone_no}</TableCell>
                  <TableCell sx={cellStyle}>{row.company_name}</TableCell>
                  <TableCell sx={cellStyle}>{row.check_in_date ? dayjs(row.check_in_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={cellStyle}>{row.check_out_date ? dayjs(row.check_out_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={cellStyle}>{row.room_type}</TableCell>
                  <TableCell sx={cellStyle}>
                    {Array.isArray(row.rooms_summary) && row.rooms_summary.length
                      ? row.rooms_summary.map((r) => r.room_number).join(", ")
                      : (row.room_number || "-")}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold' }}>
                    {row.reserved_username || row.reserved_by || row.created_by || row.username || row.user_name || "-"}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>
                    ₹{amt.total.toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>
                    ₹{amt.advance.toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right", fontWeight: "bold", ...(amt.balance > 0 ? { color: "#ff6b6b" } : {}) }}>
                    ₹{amt.balance.toFixed(2)}
                  </TableCell>
                  <TableCell sx={cellStyle}>
                    <Box component="span" sx={{
                      bgcolor: meta.color, color: "#fff", px: 1, py: 0.3, borderRadius: "10px",
                      fontSize: "10px", fontWeight: "bold",
                    }}>
                      {meta.label}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={15} align="center" sx={{ py: 3, color: "#8faac8", border: "none" }}>
                  {emptyText || "No reservation data found."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
