import { useEffect, useRef } from 'react';
import gsap from 'gsap';

// Flavor palette — pulled from the app's actual compound colors
const HELIX_COLORS = [
  '#e07a5f', // umami
  '#f2cc8f', // sweet
  '#81b29a', // sour
  '#c084fc', // floral
  '#fb923c', // fruity
  '#2a9d8f', // herbal
  '#e76f51', // spicy
  '#dda15e', // citrus
  '#34d399', // minty
  '#f472b6', // tropical
  '#a78bfa', // waxy
  '#67e8f9', // fresh
];

interface HelixDot {
  cx: number;
  cy: number;
  r: number;
  color: string;
  delay: number;
  strand: 0 | 1;
}

function generateHelix(): { dots: HelixDot[]; bridges: { x1: number; y1: number; x2: number; y2: number; delay: number }[] } {
  const dots: HelixDot[] = [];
  const bridges: { x1: number; y1: number; x2: number; y2: number; delay: number }[] = [];
  const steps = 12;
  const height = 40;
  const width = 14;
  const centerX = 16;
  const startY = 4;

  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const angle = t * Math.PI * 2.2; // ~2.2 full turns
    const y = startY + t * height;

    // Two strands, 180deg apart
    const x0 = centerX + Math.sin(angle) * width * 0.5;
    const x1 = centerX + Math.sin(angle + Math.PI) * width * 0.5;

    // Depth: which strand is in front
    const z0 = Math.cos(angle);
    const z1 = Math.cos(angle + Math.PI);

    const r0 = 1.8 + z0 * 0.6;
    const r1 = 1.8 + z1 * 0.6;

    dots.push({
      cx: x0, cy: y, r: Math.max(r0, 0.8),
      color: HELIX_COLORS[i % HELIX_COLORS.length],
      delay: i * 0.06,
      strand: 0,
    });
    dots.push({
      cx: x1, cy: y, r: Math.max(r1, 0.8),
      color: HELIX_COLORS[(i + 6) % HELIX_COLORS.length],
      delay: i * 0.06 + 0.03,
      strand: 1,
    });

    // Bridge rungs every 2 steps
    if (i % 2 === 0) {
      bridges.push({ x1: x0, y1: y, x2: x1, y2: y, delay: i * 0.06 + 0.015 });
    }
  }

  // Sort by depth so back dots render first
  dots.sort((a, b) => a.r - b.r);

  return { dots, bridges };
}

const { dots, bridges } = generateHelix();

interface Props {
  ingredients: number;
  compounds: number;
  pairings: number;
}

export function Logo({ ingredients, compounds, pairings }: Props) {
  const helixRef = useRef<SVGSVGElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!helixRef.current || hasAnimated.current) return;
    hasAnimated.current = true;

    const allDots = helixRef.current.querySelectorAll('[data-helix-dot]');
    const allBridges = helixRef.current.querySelectorAll('[data-helix-bridge]');

    gsap.from(allDots, {
      scale: 0,
      opacity: 0,
      transformOrigin: 'center center',
      duration: 0.5,
      stagger: 0.04,
      ease: 'back.out(2)',
    });

    gsap.from(allBridges, {
      scaleX: 0,
      opacity: 0,
      transformOrigin: 'center center',
      duration: 0.4,
      stagger: 0.06,
      ease: 'power3.out',
      delay: 0.15,
    });
  }, []);

  return (
    <div className="flex items-start gap-2.5">
      {/* DNA helix icon */}
      <svg
        ref={helixRef}
        width="32"
        height="48"
        viewBox="0 0 32 48"
        className="shrink-0 mt-0.5"
      >
        {/* Bridges (rungs) */}
        {bridges.map((b, i) => (
          <line
            key={`bridge-${i}`}
            data-helix-bridge
            x1={b.x1} y1={b.y1}
            x2={b.x2} y2={b.y2}
            stroke="var(--border)"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
        ))}
        {/* Dots */}
        {dots.map((d, i) => (
          <circle
            key={`dot-${i}`}
            data-helix-dot
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill={d.color}
            opacity={0.85 + d.r * 0.05}
          />
        ))}
      </svg>

      {/* Wordmark + stats */}
      <div>
        <div className="text-[17px] font-bold text-[var(--fg)] leading-none tracking-tight">
          Taste<span className="text-[var(--fg-muted)]">DNA</span>
        </div>
        <div
          className="font-mono text-[var(--fg-dim)] tracking-[0.1em] mt-1.5"
          style={{ fontSize: '10px', lineHeight: '1.15' }}
        >
          <div>{ingredients} ingredients</div>
          <div>{compounds} compounds</div>
          <div>{pairings} pairings</div>
        </div>
      </div>
    </div>
  );
}
