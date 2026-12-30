import React from "react";
import { Modal, Fade, Box, Backdrop } from "@mui/material";

/**
 * A reusable modal that fits the Dashboard layout (respects sidebar and top header)
 * @param {boolean} open - Whether the modal is open
 * @param {function} onClose - Function to call on close
 * @param {React.ReactNode} children - Contents of the modal (e.g. ReservationForm)
 */
export default function DashboardModal({ open, onClose, children }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      closeAfterTransition
      BackdropComponent={Backdrop}
      BackdropProps={{ timeout: 400, sx: { bgcolor: 'transparent' } }}
      sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', zIndex: 1300 }}
    >
      <Fade in={open}>
        <Box sx={{
          outline: 'none',
          ml: '230px', // Matches sidebar width
          mt: '8px', 
          width: 'calc(100% - 240px)',
          height: 'calc(100% - 16px)',
          maxHeight: 'calc(100vh - 16px)',
          overflowY: 'auto',
          bgcolor: '#111c31',

          borderLeft: '1px solid #3a4a6b',
          borderTop: '1px solid #3a4a6b',
          '&::-webkit-scrollbar': { width: '6px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '3px' },
        }}>
          {children}
        </Box>
      </Fade>
    </Modal>
  );
}
