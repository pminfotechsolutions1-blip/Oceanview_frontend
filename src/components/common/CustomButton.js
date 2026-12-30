import React from "react";
import { Button } from "@mui/material";

/**
 * A reusable button component with consistent styling and different color variants.
 * @param {string} label - Button text
 * @param {function} onClick - Click handler
 * @param {string} variant - 'primary' | 'success' | 'danger' | 'warning' | 'info'
 * @param {boolean} fullWidth - Whether the button should take full width
 * @param {object} sx - Extra MUI styles
 */
export default function CustomButton({ label, onClick, variant = "primary", fullWidth = true, sx = {}, ...props }) {
  const variantStyles = {
    primary: { bgcolor: '#4B90FC', hover: '#3a7ae0' },
    success: { bgcolor: '#16a34a', hover: '#15803d' },
    danger: { bgcolor: '#dc2626', hover: '#b91c1c' },
    warning: { bgcolor: '#ca8a04', hover: '#a16207' },
    info: { bgcolor: '#7c3aed', hover: '#6d28d9' },
  };

  const style = variantStyles[variant] || variantStyles.primary;

  return (
    <Button
      fullWidth={fullWidth}
      onClick={onClick}
      variant="contained"
      sx={{
        bgcolor: style.bgcolor,
        color: '#fff',
        fontWeight: 'bold',
        fontSize: '11px',
        p: 1,
        borderRadius: '20px',
        textTransform: 'uppercase',
        transition: 'all 0.2s',
        '&:hover': {
          bgcolor: style.hover,
          transform: 'translateY(-1px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        },
        ...sx
      }}
      {...props}
    >
      {label}
    </Button>
  );
}
