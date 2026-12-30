// The one button of all mobile pages: frosted dark glass, glossy top shine, coloured light glowing from the
// bottom edge, square corners. Change the look here and every mobile page follows.

const NO_CURVE = 0;

// for MUI sx: <Button sx={colorBtn('#00be0d')}>Pay</Button>
export const colorBtn = (c, h = '40px') => ({
  position: 'relative', overflow: 'visible', zIndex: 1, isolation: 'isolate',
  background: [
    // light streak that sweeps across the glass (animated, mrfSweep)
    'linear-gradient(110deg, transparent 38%, rgba(255,255,255,0.28) 50%, transparent 62%)',
    'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.2) 100%)',
    `linear-gradient(0deg, ${c}55 0%, ${c}00 60%)`,
    'linear-gradient(rgba(18,20,28,0.88), rgba(18,20,28,0.88))',
  ].join(', '),
  backgroundSize: '250% 100%, 100% 100%, 100% 100%, 100% 100%',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '200% 0, 0 0, 0 0, 0 0',
  animation: 'mrfSweep 3.6s ease-in-out infinite',
  color: '#ffffff', border: '1px solid rgba(255,255,255,0.22)', borderBottomColor: `${c}cc`, borderRadius: NO_CURVE,
  fontSize: '13px', fontWeight: 600, letterSpacing: '0.3px', textTransform: 'none', height: h, flex: 1, minWidth: 0, px: 1.5,
  whiteSpace: 'nowrap', textShadow: '0 1px 2px rgba(0,0,0,0.6)',
  boxShadow: [
    'inset 0 1px 1px rgba(255,255,255,0.45)',
    `inset 0 -6px 12px -6px ${c}`,
    // no shadow / coloured glow under the button
  ].join(', '),
  backdropFilter: 'blur(6px)',
  transition: 'transform 0.15s ease, box-shadow 0.25s ease, filter 0.25s ease',
  // glossy shine across the top half
  '&::after': {
    content: '""', position: 'absolute', top: '2px', left: '4px', right: '4px', height: '45%', borderRadius: NO_CURVE,
    background: 'linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.04) 100%)',
    zIndex: -1, pointerEvents: 'none',
  },
  // no coloured light under the bottom edge
  '&::before': { display: 'none' },
  '&:hover': { filter: 'brightness(1.12)', backgroundColor: 'transparent' },
  '&:active': { transform: 'scale(0.96)', filter: 'brightness(0.95)' },
  // disabled (below): dim, no light / shine, still shows the not-allowed cursor
  '&.Mui-disabled::before': { display: 'none' },
  '&.Mui-disabled': { color: 'rgba(255,255,255,0.6) !important', opacity: 0.5, cursor: 'not-allowed !important', pointerEvents: 'auto !important', animation: 'none' },
  // coloured light: breathes brighter / wider
  '@keyframes mrfGlow': {
    '0%, 100%': { opacity: 0.55, transform: 'scaleX(0.85)', filter: 'blur(7px)' },
    '50%': { opacity: 1, transform: 'scaleX(1.05)', filter: 'blur(9px)' },
  },
  // white shine runs left -> right, then rests
  '@keyframes mrfSweep': {
    '0%': { backgroundPosition: '200% 0, 0 0, 0 0, 0 0' },
    '55%, 100%': { backgroundPosition: '-100% 0, 0 0, 0 0, 0 0' },
  },
});

// buttons of the popups the phone shares with the web pages
export const phonePopBtn = (c, h = '38px') => ({ ...colorBtn(c, h), px: 1, fontSize: '12.5px' });

// the same button as plain CSS, for pages with class names (colour from --bc on the button)
export const buttonCss = (sel) => `
  ${sel} {
    --bc: #0eceff;
    position: relative; overflow: visible; isolation: isolate; z-index: 0;
    background:
      linear-gradient(110deg, transparent 38%, rgba(255,255,255,0.28) 50%, transparent 62%),
      linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.2) 100%),
      linear-gradient(0deg, color-mix(in srgb, var(--bc) 33%, transparent) 0%, transparent 60%),
      rgb(18,20,28) !important;
    background-size: 250% 100%, 100% 100%, 100% 100%, 100% 100% !important;
    background-repeat: no-repeat !important;
    background-position: 200% 0, 0 0, 0 0, 0 0;
    animation: mbtSweep 3.6s ease-in-out infinite;
    color: #ffffff !important; border: 1px solid rgba(255,255,255,0.22) !important; border-bottom-color: var(--bc) !important;
    border-radius: ${NO_CURVE} !important;
    height: 40px !important; font-size: 13px !important; font-weight: 600 !important; letter-spacing: 0.3px;
    text-shadow: 0 1px 2px rgba(0,0,0,0.6); cursor: pointer;
    box-shadow: inset 0 1px 1px rgba(255,255,255,0.45), inset 0 -6px 12px -6px var(--bc) !important;
    transition: transform 0.15s ease, filter 0.25s ease;
  }
  ${sel}::after {
    content: ""; position: absolute; top: 2px; left: 4px; right: 4px; height: 45%; border-radius: ${NO_CURVE};
    background: linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.04) 100%); z-index: -1; pointer-events: none;
  }
  ${sel}::before { display: none; }
  ${sel}:active { transform: scale(0.96); filter: brightness(0.95); }
  ${sel}:disabled { opacity: 0.5; animation: none; cursor: not-allowed; }
  ${sel}:disabled::before { display: none; }
  @keyframes mbtGlow {
    0%, 100% { opacity: 0.55; transform: scaleX(0.85); filter: blur(7px); }
    50% { opacity: 1; transform: scaleX(1.05); filter: blur(9px); }
  }
  @keyframes mbtSweep {
    0% { background-position: 200% 0, 0 0, 0 0, 0 0; }
    55%, 100% { background-position: -100% 0, 0 0, 0 0, 0 0; }
  }
`;
