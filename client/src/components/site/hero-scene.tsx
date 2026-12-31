"use client";
import { motion } from "motion/react";

const Wheel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 268)`}>
    <circle r="30" fill="#10261f" />
    <motion.g initial={{ rotate: -720 }} animate={{ rotate: 0 }} transition={{ duration: 1.8, ease: [0.16, 0.8, 0.3, 1] }}>
      <circle r="14" fill="#d9e4dc" />
      <path d="M0-12V12M-12 0H12" stroke="#4a6057" strokeWidth="4" />
    </motion.g>
  </g>
);
const Bin = ({ x, color, dark, children, delay }: { x: number; color: string; dark: string; children: React.ReactNode; delay: number }) => (
  <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay, duration: 0.5, ease: "easeOut" }}>
    <g transform={`translate(${x} 188)`}>
      <path d="M4 14h72l-7 94H11z" fill={color} />
      <rect width="80" height="16" rx="6" fill={dark} />
      <rect x="28" y="-7" width="24" height="9" rx="4" fill={dark} />
      <circle cx="18" cy="108" r="8" fill="#10261f" />
      <circle cx="62" cy="108" r="8" fill="#10261f" />
      <g transform="translate(40 60)" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">{children}</g>
    </g>
  </motion.g>
);

/** The banner: a collection truck pulling up to a row of sorted bins. */
export function HeroScene() {
  return (
    <svg viewBox="0 0 1200 330" className="block h-auto w-full max-md:-ml-[45%] max-md:w-[145%] max-md:max-w-none" role="img" aria-label="A collection truck beside a row of colour-coded recycling bins">
      <g fill="#f0b41c">
        <path d="M0 298V170h70v-46h84v52h50V90h66v80h54v128zM700 298V140h58V80h74v78h46v-44h92v64h60v-70h70v58h100v132z" />
        <path d="M388 298v-94h44v-36h60v52h40v78z" />
      </g>
      <g fill="#ffd968">
        {[[22, 192], [46, 192], [22, 222], [92, 146], [120, 146], [92, 176], [222, 112], [244, 112], [222, 142], [244, 142], [722, 162], [778, 102], [804, 102], [778, 132], [804, 132], [902, 138], [930, 138], [902, 168], [1050, 132], [1072, 132], [1050, 162]].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="12" height="16" />
        ))}
      </g>
      <rect y="296" width="1200" height="34" fill="#10261f" />
      <path d="M30 313H1200" stroke="#ffc933" strokeWidth="4" strokeDasharray="44 34" />

      <Bin x={690} color="#1f6fa8" dark="#174f7a" delay={0.5}>
        <path d="M-12-16H6l8 8v24h-26zM-4-2h10M-4 7h10" />
      </Bin>
      <Bin x={790} color="#e8593c" dark="#b83e24" delay={0.6}>
        <path d="M-5-20H5v7c0 5 6 7 6 14v17a3 3 0 0 1-3 3H-8a3 3 0 0 1-3-3V1c0-7 6-9 6-14z" />
      </Bin>
      <Bin x={890} color="#0a7a50" dark="#07563a" delay={0.7}>
        <path d="M-14 16C-18-8 0-18 16-18 16 4 4 16-14 16zM-14 16C-8 2 0-6 6-9" />
      </Bin>
      <Bin x={990} color="#5d7077" dark="#3d4f55" delay={0.8}>
        <path d="M-12-14h24v28h-24zM-12-6h24M-12 6h24" />
      </Bin>

      <motion.g initial={{ x: -620 }} animate={{ x: 0 }} transition={{ duration: 1.8, ease: [0.16, 0.8, 0.3, 1] }}>
        <path d="M120 96h270c14 0 24 10 24 24v132H104V126c0-18 4-30 16-30z" fill="#0a6b47" />
        <path d="M120 96c-32 22-46 62-46 104v52h46z" fill="#0b3a2a" />
        <path d="M150 96v156M362 96v156" stroke="#0b3a2a" strokeWidth="6" />
        <g transform="translate(256 172)">
          <path d="M34 0A34 34 0 1 1 22.500-25.400" fill="none" stroke="#ffc933" strokeWidth="15" strokeLinecap="round" />
          <path d="M40-50v32H8z" fill="#ffc933" />
          <circle r="9" fill="#fff" />
        </g>
        <path d="M428 126h84c12 0 20 6 25 16l27 54c4 8 6 14 6 22v38H428z" fill="#fff" />
        <path d="M452 146h54c7 0 11 3 14 9l19 41h-87z" fill="#8cc9ee" />
        <path d="M462 184l22-32" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        <path d="M428 218h142v38H428z" fill="#e8593c" />
        <rect x="552" y="224" width="20" height="14" rx="4" fill="#fff3cc" />
        <path d="M452 206h20" stroke="#10261f" strokeWidth="5" strokeLinecap="round" />
        <rect x="84" y="250" width="494" height="18" rx="5" fill="#10261f" />
        <rect x="462" y="112" width="34" height="14" rx="5" fill="#e8593c" />
        <Wheel x={170} />
        <Wheel x={338} />
        <Wheel x={500} />
      </motion.g>
    </svg>
  );
}
