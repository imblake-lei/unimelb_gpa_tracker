import { useId } from "react";

interface BrandMarkProps {
  className?: string;
}

/**
 * M-3 Liquid-Glass 3-Year WAM Wing brand mark (matches app/icon.svg).
 * Uses React useId() so multiple instances never collide on SVG gradient/filter IDs.
 */
export function BrandMark({ className = "h-8 w-8 shrink-0" }: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `m3_bg_${uid}`;
  const b1Id = `m3_b1_${uid}`;
  const b2Id = `m3_b2_${uid}`;
  const b3Id = `m3_b3_${uid}`;
  const arcId = `m3_arc_${uid}`;
  const glowId = `m3_glow_${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={bgId} cx="72%" cy="20%" r="88%">
          <stop offset="0%" stopColor="#154D94" />
          <stop offset="52%" stopColor="#082752" />
          <stop offset="100%" stopColor="#041126" />
        </radialGradient>
        <linearGradient id={b1Id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id={b2Id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#BFDBFE" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={b3Id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.58" />
        </linearGradient>
        <linearGradient
          id={arcId}
          x1="20"
          y1="74"
          x2="106"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#C89F52" />
          <stop offset="55%" stopColor="#F6E0AD" />
          <stop offset="100%" stopColor="#FFF8E1" />
        </linearGradient>
        <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation="4.5"
            floodColor="#F6E0AD"
            floodOpacity="0.55"
          />
        </filter>
      </defs>

      <rect width="128" height="128" rx="30" fill={`url(#${bgId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="125"
        height="125"
        rx="28.5"
        stroke="#FFFFFF"
        strokeOpacity="0.2"
        strokeWidth="1.5"
      />

      <line
        x1="20"
        y1="102"
        x2="108"
        y2="102"
        stroke="#93C5FD"
        strokeOpacity="0.28"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <rect
        x="24"
        y="68"
        width="21"
        height="30"
        rx="7"
        fill={`url(#${b1Id})`}
        stroke="#FFFFFF"
        strokeOpacity="0.32"
        strokeWidth="1.3"
      />
      <rect
        x="53.5"
        y="50"
        width="21"
        height="48"
        rx="7"
        fill={`url(#${b2Id})`}
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="1.3"
      />
      <rect
        x="83"
        y="30"
        width="21"
        height="68"
        rx="7"
        fill={`url(#${b3Id})`}
        stroke="#FFFFFF"
        strokeOpacity="0.82"
        strokeWidth="1.4"
      />

      <g filter={`url(#${glowId})`}>
        <path
          d="M22 58C44 54 68 42 96 20"
          stroke={`url(#${arcId})`}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="96" cy="20" r="5.5" fill="#FFF8E1" />
      </g>
    </svg>
  );
}
