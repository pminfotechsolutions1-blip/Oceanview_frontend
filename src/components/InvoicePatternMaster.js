import { useEffect, useState } from "react";
import { Box, Typography, Button, TextField, Paper } from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";

const api = new API();

export default function InvoicePatternMaster() {
  const [pattern, setPattern] = useState("HOV-2026-00001");
  const [loading, setLoading] = useState(false);

  // show the pattern last saved, so a refresh keeps it
  useEffect(() => {
    api.get("api/reports/invoice-pattern", null, true)
      .then((res) => { if (res?.data?.pattern) setPattern(res.data.pattern); })
      .catch(() => { });
  }, []);

  const handleSubmit = async () => {
    if (!pattern.trim()) {
      toast.error("Please enter a valid pattern");
      return;
    }
    setLoading(true);
    try {
      const res = await api.post("api/reports/reset-invoice-sequence", { pattern });
      if (res && res.data) {
        toast.success(res.data.message || "Invoice pattern updated successfully");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update pattern");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 600 }}>
      <Typography variant="h6" sx={{ color: "white", mb: 2 }}>Invoice Pattern Settings</Typography>
      <Paper sx={{ p: 3, bgcolor: "#0e1729", border: "1px solid #3a4a6b", color: "white" }}>
        <Typography variant="body2" sx={{ mb: 2, color: "#8faac8" }}>
          Set the starting pattern for invoice numbers. This will reset the sequence.
        </Typography>
        <TextField
          fullWidth
          label="Invoice Pattern"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder="HOV-2026-00001"
          sx={{
            mb: 3,
            input: { color: "white" },
            label: { color: "#8faac8" },
            "& .MuiOutlinedInput-root": {
              "& fieldset": { borderColor: "#3a4a6b" },
              "&:hover fieldset": { borderColor: "#4B90FC" },
            },
          }}
        />
        <Button
          variant="contained"
          color="primary"
          onClick={handleSubmit}
          disabled={loading}
          fullWidth
          sx={{ borderRadius: 2, py: 1, fontWeight: 'bold' }}
        >
          {loading ? "Updating..." : "Reset Invoice Sequence"}
        </Button>
      </Paper>
    </Box>
  );
}
