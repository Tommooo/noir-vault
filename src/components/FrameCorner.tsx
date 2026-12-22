export default function FrameCorner() {
  return (
    <svg className="frame-corner" viewBox="0 0 420 420" role="img" aria-label="Corner of a 20 mm matte-black wood frame">
      <rect width="420" height="420" fill="#eeece7" />
      <g transform="translate(36 36)">
        <path d="M0 0h348v348H0z" fill="#171614" />
        <path d="M0 0h78L54 24H24L0 0z" fill="#22211e" />
        <path d="M0 0v78L24 54V24L0 0z" fill="#1c1b19" />
        <path d="M0 0l24 24" stroke="rgba(255,255,255,.18)" strokeWidth="1.2" />
        <path d="M24 24h300v300H24z" fill="#0e0d0c" />
        <path d="M30 30h288v288H30z" fill="#d5d3ce" />
        <path d="M30 30h288v7H30z" fill="rgba(255,255,255,.28)" />
        <path d="M24 24h8v300h-8z" fill="#0b0a09" />
        <path d="M24 24h300v8H24z" fill="#0b0a09" />
      </g>
    </svg>
  );
}
