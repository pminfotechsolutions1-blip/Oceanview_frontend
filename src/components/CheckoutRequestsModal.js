import React, { useState, useEffect } from "react";
import { Box, Typography, Modal, Backdrop, Fade, Table, TableHead, TableBody, TableRow, TableCell, Paper, IconButton, CircularProgress, Button } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import API from "../API/API";
import dayjs from "dayjs";
import { toast } from "react-toastify";

const api = new API();

export default function CheckoutRequestsModal({ open, onClose }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    if (open) {
      fetchRequests();
    }
  }, [open]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get("api/checkout-requests");
      let data = res?.data?.data || res?.data || [];
      const pendingRequests = Array.isArray(data) 
        ? data.filter(req => (req.status || '').toUpperCase() === 'PENDING') 
        : [];
      setRequests(pendingRequests);
    } catch (e) {
      console.error("Failed to fetch checkout requests", e);
      toast.error("Failed to load checkout requests");
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeAfterTransition
      BackdropComponent={Backdrop}
      BackdropProps={{ timeout: 500 }}
    >
      <Fade in={open}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: { xs: 'calc(100% - 16px)', sm: '80%' }, maxWidth: '900px', maxHeight: { xs: '92vh', sm: '80vh' },
          bgcolor: '#0e1729', border: '1px solid #4D5E69', borderRadius: '4px',
          boxShadow: 24, display: 'flex', flexDirection: 'column', outline: 'none'
        }}>
          {/* Header */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#2C8D8D', px: { xs: 1.5, sm: 2 }, py: { xs: 0.8, sm: 1 }, borderTopLeftRadius: '4px', borderTopRightRadius: '4px' }}>
            <Typography sx={{ color: '#fff', fontSize: { xs: '13px', sm: '15px' }, fontWeight: 'bold' }}>
              Checkout Requests
            </Typography>
            <IconButton onClick={onClose} size="small" sx={{ color: '#fff', p: 0.5 }}>
              <CloseIcon sx={{ fontSize: { xs: '18px', sm: '20px' } }} />
            </IconButton>
          </Box>

          {/* Content */}
          <Box sx={{ p: { xs: 1, sm: 2 }, overflowY: 'auto', flex: 1, bgcolor: '#111C31' }}>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress sx={{ color: '#4B90FC' }} />
              </Box>
            ) : requests.length === 0 ? (
              <Typography sx={{ color: '#8faac8', textAlign: 'center', p: 3, fontSize: { xs: '11px', sm: '13px' } }}>
                No checkout requests found.
              </Typography>
            ) : (
              <Paper sx={{ width: '100%', overflowX: 'auto', bgcolor: '#223344', border: '1px solid #4D5E69', borderRadius: '0px' }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Room No</TableCell>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Guest Name</TableCell>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Status</TableCell>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Requested By</TableCell>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Time</TableCell>
                      <TableCell sx={{ bgcolor: '#1a2236', color: '#8faac8', fontSize: { xs: '10.5px', sm: '11px' }, borderBottom: '1px solid #4D5E69', textAlign: 'center', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {requests.map((row) => (
                      <TableRow 
                        key={row.id}
                        hover
                        sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}
                      >
                        <TableCell sx={{ color: '#00e5ff', fontSize: { xs: '11px', sm: '12px' }, borderBottom: '1px solid #3a4a6b', fontWeight: 'bold', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>
                          {row.room_number || "N/A"}
                        </TableCell>
                        <TableCell sx={{ color: '#fff', fontSize: { xs: '11px', sm: '12px' }, borderBottom: '1px solid #3a4a6b', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>
                          {row.guest_name || "N/A"}
                          {row.guest_phone_no && <Typography sx={{ fontSize: { xs: '9.5px', sm: '10px' }, color: '#8faac8' }}>{row.guest_phone_no}</Typography>}
                        </TableCell>
                        <TableCell sx={{ color: row.status === 'PENDING' ? '#ff9800' : '#4caf50', fontSize: { xs: '11px', sm: '12px' }, borderBottom: '1px solid #3a4a6b', fontWeight: 'bold', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>
                          {row.status || "N/A"}
                        </TableCell>
                        <TableCell sx={{ color: '#fff', fontSize: { xs: '11px', sm: '12px' }, borderBottom: '1px solid #3a4a6b', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>
                          {row.requested_by || "N/A"}
                        </TableCell>
                        <TableCell sx={{ color: '#ff4f4f', fontSize: { xs: '11px', sm: '12px' }, borderBottom: '1px solid #3a4a6b', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 }, whiteSpace: 'nowrap' }}>
                          {row.requested_at ? dayjs(row.requested_at).format("DD-MM-YYYY hh:mm A") : "N/A"}
                        </TableCell>
                        <TableCell sx={{ borderBottom: '1px solid #3a4a6b', textAlign: 'center', py: { xs: 0.8, sm: 1 }, px: { xs: 0.8, sm: 1.5 } }}>
                          <Button 
                            variant="contained" 
                            size="small" 
                            sx={{ bgcolor: '#8bc34a', color: '#fff', fontSize: { xs: '9.5px', sm: '10px' }, fontWeight: 'bold', textTransform: 'none', '&:hover': { bgcolor: '#689f38' }, height: { xs: '22px', sm: '24px' }, px: { xs: 1, sm: 1.5 } }}
                            onClick={() => {
                              if(row.check_in_id) {
                                navigate(`/checkout-form/${row.check_in_id}`, { state: { request_id: row.id, requested_at: row.requested_at } });
                                onClose();
                              }
                            }}
                          >
                            Checkout
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Paper>
            )}
          </Box>
        </Box>
      </Fade>
    </Modal>
  );
}
