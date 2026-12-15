import React, { useId } from 'react';
import './fleet-hero-artwork.css';

/* Decorative hero illustration: an original three-quarter view of a cast,
   fin-cooled induction motor on a restrained drafting grid. Every colour is
   strictly neutral gray (equal red, green and blue channels) on a dark slate
   stage; all shading is static gradient detail with no motion or external
   assets. Purely presentational — hidden from assistive technology. */

const K = 0.37;

// Axial cooling fins: angle t around the near half of the frame (deg).
// Values are pre-computed here so the drawing stays deterministic.
const FINS = [
  { t: 15, lit: 0.95 },
  { t: 30, lit: 1 },
  { t: 45, lit: 0.97 },
  { t: 60, lit: 0.86 },
  { t: 75, lit: 0.72 },
  { t: 90, lit: 0.58 },
  { t: 105, lit: 0.44 },
  { t: 120, lit: 0.34 },
  { t: 135, lit: 0.3 },
  { t: 150, lit: 0.35 },
  { t: 165, lit: 0.45 },
].map(({ t, lit }) => {
  const rad = (t * Math.PI) / 180;
  const y = -(58 * Math.cos(rad)).toFixed(2);
  const shift = (K * 58 * Math.sin(rad)).toFixed(2);
  return { y: Number(y), shift: Number(shift), lit };
});

const GRID_X = [40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480];
const GRID_Y = [20, 60, 100, 140, 180, 220, 260];
const CROSSES = [[120, 60], [400, 60], [40, 180], [120, 260], [400, 260]];
const TICKS = Array.from({ length: 17 }, (_, i) => 24 + i * 11);

function Foot({ xc, fill, stroke, url }) {
  // Oblique cast foot: tapered web under the frame plus a bolted base plate.
  const plateNearLeft = xc - 35.1;
  const plateNearRight = xc + 12.9;
  const plateBackRight = plateNearRight + 22.2;
  const plateBackLeft = plateNearLeft + 22.2;
  const webNear = `${xc - 18.6} 50 ${xc + 1.4} 50 ${xc + 7.4} 82 ${xc - 26.6} 82`;
  const webEnd = `${xc + 1.4} 50 ${xc + 20.6} 44.8 ${xc + 26.6} 76.8 ${xc + 7.4} 82`;
  const bolts = [xc - 24, xc + 2];
  return (
    <g strokeLinejoin="round">
      {/* base plate top face */}
      <path d={`M${plateNearLeft} 82 H${plateNearRight} L${plateBackRight} 76 H${plateBackLeft} Z`}
        fill={fill.plateTop} stroke={stroke.soft} strokeWidth="1" />
      {/* base plate right end face */}
      <path d={`M${plateNearRight} 82 L${plateBackRight} 76 V86 L${plateNearRight} 92 Z`}
        fill={fill.plateEnd} stroke={stroke.soft} strokeWidth="1" />
      {/* base plate near face */}
      <rect x={plateNearLeft} y="82" width={plateNearRight - plateNearLeft} height="10" rx="1.5"
        fill={url('plate')} stroke={stroke.soft} strokeWidth="1.1" />
      <path d={`M${plateNearLeft + 3} 83.2 H${plateNearRight - 2}`} fill="none"
        stroke={fill.edge} strokeWidth="1" opacity=".7" />
      {/* mounting bolts on the plate top */}
      {bolts.map(bx => (
        <g key={bx}>
          <ellipse cx={bx} cy="78.6" rx="3.4" ry="1.8" fill={fill.bolt} stroke={stroke.strong} strokeWidth="0.8" />
          <ellipse cx={bx} cy="78.5" rx="1.3" ry="0.7" fill="#171717" stroke="none" />
        </g>
      ))}
      {/* cast web: front-right end face then near face */}
      <polygon points={webEnd} fill={fill.webEnd} stroke={stroke.soft} strokeWidth="1.1" />
      <polygon points={webNear} fill={url('web')} stroke={stroke.soft} strokeWidth="1.2" />
      <path d={`M${xc - 14} 57 L${xc - 21.5} 80.5`} fill="none" stroke={fill.edge} strokeWidth="1"
        opacity=".35" />
    </g>
  );
}

export default function FleetHeroArtwork({ className }) {
  const rawId = useId();
  const uid = `fha${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const id = name => `${uid}-${name}`;
  const url = name => `url(#${uid}-${name})`;
  const rootClass = className ? `fleet-hero-artwork ${className}` : 'fleet-hero-artwork';

  return (
    <div className={rootClass} aria-hidden="true">
      <svg viewBox="0 0 520 300" role="presentation" focusable="false"
        preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id={id('stage')} cx="56%" cy="42%" r="78%">
            <stop offset="0" stopColor="#282828" />
            <stop offset="0.52" stopColor="#1b1b1b" />
            <stop offset="1" stopColor="#111111" />
          </radialGradient>
          <linearGradient id={id('stage-light')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.05" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.22" />
          </linearGradient>
          <radialGradient id={id('shadow')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#040404" stopOpacity="0.85" />
            <stop offset="0.62" stopColor="#050505" stopOpacity="0.42" />
            <stop offset="1" stopColor="#080808" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={id('body')} gradientUnits="userSpaceOnUse" x1="0" y1="-58" x2="0" y2="58">
            <stop offset="0" stopColor="#a8a8a8" />
            <stop offset="0.14" stopColor="#cbcbcb" />
            <stop offset="0.3" stopColor="#979797" />
            <stop offset="0.52" stopColor="#5d5d5d" />
            <stop offset="0.74" stopColor="#373737" />
            <stop offset="0.9" stopColor="#252525" />
            <stop offset="1" stopColor="#404040" />
          </linearGradient>
          <linearGradient id={id('collar')} gradientUnits="userSpaceOnUse" x1="0" y1="-62" x2="0" y2="62">
            <stop offset="0" stopColor="#9c9c9c" />
            <stop offset="0.12" stopColor="#c8c8c8" />
            <stop offset="0.3" stopColor="#8b8b8b" />
            <stop offset="0.55" stopColor="#515151" />
            <stop offset="0.78" stopColor="#313131" />
            <stop offset="0.92" stopColor="#252525" />
            <stop offset="1" stopColor="#424242" />
          </linearGradient>
          <linearGradient id={id('cowl')} gradientUnits="userSpaceOnUse" x1="0" y1="-55" x2="0" y2="55">
            <stop offset="0" stopColor="#7c7c7c" />
            <stop offset="0.18" stopColor="#9d9d9d" />
            <stop offset="0.42" stopColor="#616161" />
            <stop offset="0.64" stopColor="#3a3a3a" />
            <stop offset="0.84" stopColor="#262626" />
            <stop offset="1" stopColor="#3c3c3c" />
          </linearGradient>
          <linearGradient id={id('ring')} gradientUnits="userSpaceOnUse" x1="36" y1="-60" x2="80" y2="60">
            <stop offset="0" stopColor="#bdbdbd" />
            <stop offset="0.38" stopColor="#717171" />
            <stop offset="0.72" stopColor="#363636" />
            <stop offset="1" stopColor="#1f1f1f" />
          </linearGradient>
          <radialGradient id={id('dome')} cx="0.32" cy="0.26" r="0.86">
            <stop offset="0" stopColor="#c9c9c9" />
            <stop offset="0.22" stopColor="#969696" />
            <stop offset="0.5" stopColor="#5c5c5c" />
            <stop offset="0.78" stopColor="#313131" />
            <stop offset="1" stopColor="#1c1c1c" />
          </radialGradient>
          <linearGradient id={id('boss')} gradientUnits="userSpaceOnUse" x1="54" y1="-25" x2="76" y2="25">
            <stop offset="0" stopColor="#d4d4d4" />
            <stop offset="0.35" stopColor="#909090" />
            <stop offset="0.7" stopColor="#4c4c4c" />
            <stop offset="1" stopColor="#292929" />
          </linearGradient>
          <linearGradient id={id('shaft')} gradientUnits="userSpaceOnUse" x1="0" y1="-11" x2="0" y2="11">
            <stop offset="0" stopColor="#e8e8e8" />
            <stop offset="0.16" stopColor="#cecece" />
            <stop offset="0.38" stopColor="#9e9e9e" />
            <stop offset="0.58" stopColor="#6c6c6c" />
            <stop offset="0.8" stopColor="#3e3e3e" />
            <stop offset="1" stopColor="#262626" />
          </linearGradient>
          <linearGradient id={id('shaft-end')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b4b4b4" />
            <stop offset="0.48" stopColor="#676767" />
            <stop offset="1" stopColor="#252525" />
          </linearGradient>
          <linearGradient id={id('key')} gradientUnits="userSpaceOnUse" x1="0" y1="-12.5" x2="0" y2="-6">
            <stop offset="0" stopColor="#f1f1f1" />
            <stop offset="0.55" stopColor="#bcbcbc" />
            <stop offset="1" stopColor="#6e6e6e" />
          </linearGradient>

          <linearGradient id={id('box')} gradientUnits="userSpaceOnUse" x1="0" y1="-97" x2="0" y2="-64">
            <stop offset="0" stopColor="#7e7e7e" />
            <stop offset="0.28" stopColor="#5e5e5e" />
            <stop offset="0.72" stopColor="#3b3b3b" />
            <stop offset="1" stopColor="#2a2a2a" />
          </linearGradient>
          <linearGradient id={id('lid')} gradientUnits="userSpaceOnUse" x1="0" y1="-105" x2="0" y2="-96">
            <stop offset="0" stopColor="#cbcbcb" />
            <stop offset="0.45" stopColor="#909090" />
            <stop offset="1" stopColor="#616161" />
          </linearGradient>
          <linearGradient id={id('lid-top')} gradientUnits="userSpaceOnUse" x1="-79" y1="-109" x2="-4" y2="-104">
            <stop offset="0" stopColor="#e3e3e3" />
            <stop offset="0.55" stopColor="#ababab" />
            <stop offset="1" stopColor="#828282" />
          </linearGradient>
          <linearGradient id={id('gland')} gradientUnits="userSpaceOnUse" x1="0" y1="-77" x2="0" y2="-67">
            <stop offset="0" stopColor="#8a8a8a" />
            <stop offset="0.5" stopColor="#4e4e4e" />
            <stop offset="1" stopColor="#1f1f1f" />
          </linearGradient>

          <linearGradient id={id('plate')} gradientUnits="userSpaceOnUse" x1="0" y1="82" x2="0" y2="92">
            <stop offset="0" stopColor="#6e6e6e" />
            <stop offset="0.5" stopColor="#4b4b4b" />
            <stop offset="1" stopColor="#323232" />
          </linearGradient>
          <linearGradient id={id('web')} gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="82">
            <stop offset="0" stopColor="#5c5c5c" />
            <stop offset="0.55" stopColor="#404040" />
            <stop offset="1" stopColor="#2c2c2c" />
          </linearGradient>
        </defs>

        {/* stage */}
        <rect width="520" height="300" fill={url('stage')} />
        <rect width="520" height="300" fill={url('stage-light')} />

        {/* restrained drafting grid, arcs and registration marks */}
        <g stroke="#d0d0d0" strokeWidth="1" opacity="0.055">
          {GRID_X.map(x => <line key={`gx${x}`} x1={x} y1="0" x2={x} y2="300" />)}
          {GRID_Y.map(y => <line key={`gy${y}`} x1="0" y1={y} x2="520" y2={y} />)}
        </g>
        <g fill="none" stroke="#cfcfcf">
          <circle cx="262" cy="148" r="198" strokeWidth="1" strokeDasharray="3 8" opacity="0.1" />
          <circle cx="262" cy="148" r="150" strokeWidth="1" strokeDasharray="2 10" opacity="0.06" />
        </g>
        <g stroke="#ededed" strokeWidth="1" opacity="0.32" fill="none">
          {CROSSES.map(([x, y]) => (
            <g key={`c${x}-${y}`}>
              <path d={`M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}`} />
            </g>
          ))}
          <path d="M16 34V16H34M504 266V284H486" strokeWidth="1.2" />
        </g>
        <g stroke="#c8c8c8" strokeWidth="1" opacity="0.36">
          {TICKS.map((x, i) => (
            <line key={`t${x}`} x1={x} y1="286" x2={x} y2={i % 4 === 0 ? 279 : 282.5} />
          ))}
          <path d="M24 286H200" opacity="0.5" />
        </g>

        {/* motor, drawn in axis coordinates then rotated for the 3/4 view */}
        <g transform="translate(252 146) rotate(12)">
          <ellipse cx="-22" cy="-96" rx="196" ry="12" fill={url('shadow')}
            transform="translate(0 192)" />

          <Foot xc={-78} url={url} fill={{ plateTop: '#6a6a6a', plateEnd: '#292929', webEnd: '#2f2f2f', bolt: '#bcbcbc', edge: '#d6d6d6' }}
            stroke={{ soft: '#a6a6a6', strong: '#d0d0d0' }} />
          <Foot xc={14} url={url} fill={{ plateTop: '#6a6a6a', plateEnd: '#292929', webEnd: '#2f2f2f', bolt: '#bcbcbc', edge: '#d6d6d6' }}
            stroke={{ soft: '#a6a6a6', strong: '#d0d0d0' }} />

          {/* fan cowl at the rear */}
          <g>
            <path d="M-124 -55H-100V55H-124Z" fill={url('cowl')} />
            <ellipse cx="-124" cy="0" rx="36" ry="55" fill={url('cowl')} stroke="#c6c6c6" strokeWidth="1.5" />
            <g fill="none" strokeLinecap="round">
              <path d="M-133 -41C-146 -25 -146 25 -133 41" stroke="#151515" strokeWidth="4.4" opacity="0.9" />
              <path d="M-137.5 -36C-148.5 -21 -148.5 21 -137.5 36" stroke="#bcbcbc" strokeWidth="1.3" opacity="0.62" />
              <path d="M-142 -27C-150 -15 -150 15 -142 27" stroke="#151515" strokeWidth="4" opacity="0.9" />
              <path d="M-145.5 -22C-152 -12 -152 12 -145.5 22" stroke="#b4b4b4" strokeWidth="1.2" opacity="0.56" />
              <path d="M-150 -12C-153.5 -6 -153.5 6 -150 12" stroke="#151515" strokeWidth="3.2" opacity="0.85" />
            </g>
            <path d="M-114 -55A22.9 55 0 0 0 -114 55" fill="none" stroke="#8f8f8f" strokeWidth="1.1" opacity="0.7" />
          </g>

          {/* finned stator frame */}
          <path d="M-120 -58H44A21.5 58 0 0 0 44 58H-120Z" fill={url('body')} stroke="#dedede" strokeWidth="1.6" strokeLinejoin="round" />
          <g fill="none" strokeLinecap="butt">
            {FINS.map(({ y, shift, lit }) => {
              const xL = -116 - shift;
              const xR = 60 - shift;
              return (
                <g key={y}>
                  <line x1={xL} y1={y + 1.8} x2={xR} y2={y + 1.8} stroke="#141414" strokeWidth="3.2" opacity={0.42 + 0.3 * lit} />
                  <line x1={xL} y1={y} x2={xR} y2={y} stroke="#e4e4e4" strokeWidth="1.7" opacity={lit} />
                  <line x1={xL + 4} y1={y - 0.9} x2={xR - 4} y2={y - 0.9} stroke="#ffffff" strokeWidth="0.75" opacity={lit * 0.85} />
                </g>
              );
            })}
          </g>

          {/* terminal housing with raised lid and cable gland */}
          <g strokeLinejoin="round">
            <path d="M-79 -100 L-69 -106 H-7 L-2 -101 V-67 L-10 -63 H-72 L-79 -68Z"
              fill={url('box')} stroke="#b8b8b8" strokeWidth="1.4" />
            <path d="M-79 -100 L-69 -106 H-7 L-2 -101 L-12 -96 H-72Z"
              fill={url('lid-top')} stroke="#dedede" strokeWidth="1.2" />
            <path d="M-72 -96 H-12 V-91 H-72Z" fill={url('lid')} stroke="#c9c9c9" strokeWidth="1" />
            <path d="M-72 -91 V-68 M-12 -91 V-66" fill="none" stroke="#8b8b8b" strokeWidth="1" />
            <path d="M-47 -65 V-58 H-35 V-65" fill={url('gland')} stroke="#c5c5c5" strokeWidth="1" />
            <path d="M-45 -59 V-55 H-37 V-59" fill="#3a3a3a" stroke="#a9a9a9" strokeWidth=".8" />
            <circle cx="-70" cy="-94" r="1.5" fill="#d0d0d0" stroke="none" />
            <circle cx="-14" cy="-94" r="1.5" fill="#d0d0d0" stroke="none" />
          </g>

          {/* rear collar band */}
          <path d="M-120 -62H-102A22.9 62 0 0 0 -102 62H-120A22.9 62 0 0 1 -120 -62Z"
            fill={url('collar')} stroke="#dcdcdc" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-120 -62A22.9 62 0 0 0 -97.1 0" fill="none" stroke="#9c9c9c" strokeWidth="1.1" opacity="0.75" />

          {/* front flange band */}
          <path d="M42 -62H58A22.9 62 0 0 0 58 62H42A22.9 62 0 0 1 42 -62Z"
            fill={url('collar')} stroke="#dedede" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M44 55A22 56 0 0 1 44 -55" fill="none" stroke="#242424" strokeWidth="1.4" opacity="0.5" />

          {/* front face ring */}
          <ellipse cx="58" cy="0" rx="22.9" ry="62" fill={url('ring')} stroke="#e6e6e6" strokeWidth="1.8" />
          <ellipse cx="58.6" cy="0" rx="21.2" ry="58.4" fill="none" stroke="#8f8f8f" strokeWidth="0.9" opacity="0.75" />

          {/* cast end shield dome */}
          <ellipse cx="61" cy="0" rx="19.4" ry="53.4" fill={url('dome')} stroke="#d2d2d2" strokeWidth="1.5" />
          <ellipse cx="63" cy="0" rx="16.2" ry="45.4" fill="none" stroke="#8e8e8e" strokeWidth="1.1" opacity="0.7" />
          <path d="M51 -47C55 -50.5 61 -52.5 67 -51.5" fill="none" stroke="#f0f0f0" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />

          {/* end shield bolts */}
          {[
            [74, -21.5], [61, -43], [48, -21.5], [48, 21.5], [61, 43], [74, 21.5],
          ].map(([bx, by]) => (
            <g key={`${bx}-${by}`}>
              <circle cx={bx + 0.5} cy={by + 0.7} r="2.7" fill="#141414" opacity="0.55" />
              <circle cx={bx} cy={by} r="2.5" fill="#9a9a9a" stroke="#ededed" strokeWidth="0.9" />
              <circle cx={bx} cy={by} r="1" fill="#2a2a2a" />
            </g>
          ))}

          {/* bearing boss and seal */}
          <ellipse cx="65" cy="0" rx="10.6" ry="25.6" fill={url('boss')} stroke="#e4e4e4" strokeWidth="1.5" />
          <ellipse cx="67" cy="0" rx="7.2" ry="18.4" fill="#181818" stroke="#a2a2a2" strokeWidth="1.2" />
          <ellipse cx="67.4" cy="0" rx="4.6" ry="12.6" fill="none" stroke="#5e5e5e" strokeWidth="1" />

          {/* stepped shaft, key and machined highlight */}
          <g>
            <rect x="66" y="-10.5" width="160" height="21" fill={url('shaft')} stroke="none" />
            <line x1="169" y1="-10.4" x2="169" y2="10.4" stroke="#e0e0e0" strokeWidth="1.3" />
            <line x1="169" y1="10.4" x2="226" y2="10.4" stroke="#1c1c1c" strokeWidth="1.6" />
            <line x1="169" y1="-10.4" x2="226" y2="-10.4" stroke="#f2f2f2" strokeWidth="1.5" />
            <rect x="169" y="-8.4" width="57" height="16.8" fill={url('shaft')} />
            <line x1="169" y1="-8.4" x2="226" y2="-8.4" stroke="#f4f4f4" strokeWidth="1.2" />
            <line x1="169" y1="8.4" x2="226" y2="8.4" stroke="#1b1b1b" strokeWidth="1.5" />
            <line x1="73" y1="-6.2" x2="163" y2="-6.2" stroke="#ffffff" strokeWidth="1.1" opacity="0.62" />
            <path d="M169 -10.4C172.4 -9.6 174.2 -5 174.2 0C174.2 5 172.4 9.6 169 10.4Z" fill="#b8b8b8" stroke="#e8e8e8" strokeWidth="1.1" />
            <ellipse cx="226" cy="0" rx="3.4" ry="8.4" fill={url('shaft-end')} stroke="#d4d4d4" strokeWidth="1.3" />
            <path d="M222 -6.8C223.6 -4 224 -2 224 0" fill="none" stroke="#f0f0f0" strokeWidth="0.9" opacity="0.7" />
            {/* keyway and key */}
            <rect x="107" y="-9.6" width="27" height="5.4" rx="1.6" fill="#161616" />
            <rect x="109" y="-12.6" width="22" height="5.6" rx="1.4" fill={url('key')} stroke="#f0f0f0" strokeWidth="1" />
            <line x1="112" y1="-10" x2="128" y2="-10" stroke="#ffffff" strokeWidth="0.8" opacity="0.8" />
            <line x1="109.5" y1="-4.4" x2="131.5" y2="-4.4" stroke="#2a2a2a" strokeWidth="1.4" opacity="0.8" />
          </g>
        </g>
      </svg>
    </div>
  );
}
