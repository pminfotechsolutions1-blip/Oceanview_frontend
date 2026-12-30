import React from "react";
import { styled, keyframes } from "@mui/material/styles";
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

const rotate = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const StyledSuperButton = styled('button')(({ theme, customcolor }) => ({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  padding: '10px 15px',
  background: 'linear-gradient(145deg, #0f0f0f, #1c1c1c)',
  border: '2px solid rgba(255, 255, 255, 0.2)',
  borderRadius: '6px', // Restored for a professional rectangular look
  color: '#fff',
  fontSize: '14px',
  fontWeight: '600',
  letterSpacing: '0.5px',
  cursor: 'pointer',
  overflow: 'hidden',
  transition: 'all 0.4s ease-in-out',
  boxShadow: `0 0 15px ${customcolor || '#0daf74'}33`, // Restored dynamic shadow with user's green
  backdropFilter: 'blur(8px)',
  zIndex: 1,
  width: '100%', // Modified to fit forms better

  '&::before': {
    content: '""',
    position: 'absolute',
    top: '-50%',
    left: '-50%',
    width: '200%',
    height: '200%',
    background: `conic-gradient(from 0deg, ${customcolor}, transparent, ${customcolor})`,
    animation: `${rotate} 4s linear infinite`,
    zIndex: -2,
  },

  '&::after': {
    content: '""',
    position: 'absolute',
    inset: '2px',
    background: '#0a0a0a',
    borderRadius: 'inherit',
    zIndex: -1,
  },

  '&:disabled': {
    cursor: 'not-allowed',
    opacity: 0.6,
    filter: 'grayscale(1)',
    '&::before': {
      animationPlayState: 'paused',
      opacity: 0.2
    }
  }
}));

/**
 * Super Button with rotating neon border
 */
export default function SuperButton({ label, onClick, variant = "primary", color: customPropColor, ...props }) {
  const variantColors = {
    primary: '#00ffff',
    success: '#0daf74',
    danger: '#ff4444',
    warning: '#ffbb33',
    info: '#aa66cc',
  };

  // Intelligent check: if variant starts with '#' it's a hex code, use it directly.
  const themeColor = (typeof variant === 'string' && variant.startsWith('#'))
    ? variant
    : (customPropColor || variantColors[variant] || variantColors.primary);

  return (
    <StyledSuperButton onClick={onClick} customcolor={themeColor} {...props}>
      {label}
      {/* <ArrowForwardIcon className="arrow" /> */}
    </StyledSuperButton>
  );
}
