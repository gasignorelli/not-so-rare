"use client";
import { useEffect, useRef, useState } from "react";

/** Four groups of people (families, associations, research, centres) linked together. `active` lights one group. */
export function NetworkArt({ labels, active = -1 }: { labels: string[]; active?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w: W, h: H } = size;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sm = W < 420 || H < 200;
  const hubs = [[0.24, 0.3], [0.74, 0.24], [0.3, 0.74], [0.78, 0.7]].map(([x, y]) => [x * W, y * H]);
  const R = Math.min(W, H) * (sm ? 0.2 : 0.17), hr = sm ? 9 : 13;
  const spokes: React.ReactNode[] = [], dots: React.ReactNode[] = [];
  if (W) hubs.forEach((h, i) => {
    const on = i === active;
    for (let k = 0; k < (sm ? 9 : 14); k++) {
      const a = rnd() * Math.PI * 2, rr = R * (0.45 + rnd() * 0.75);
      const x = h[0] + Math.cos(a) * rr, y = h[1] + Math.sin(a) * rr;
      spokes.push(<line key={`l${i}-${k}`} x1={h[0]} y1={h[1]} x2={x} y2={y} stroke="#fff" strokeOpacity={on ? 0.4 : 0.14} />);
      const coral = rnd() < 0.3;
      dots.push(<circle key={`d${i}-${k}`} cx={x} cy={y} r={(sm ? 2.4 : 3) + rnd() * (sm ? 2 : 3)} fill={coral ? "#ff8a7a" : "#f4f2ff"} fillOpacity={on ? 0.95 : 0.55 + rnd() * 0.35} />);
    }
  });
  return (
    <div className="fig" ref={ref}>
      <svg role="img" aria-label={labels.join(", ")}>
        <defs><radialGradient id="g"><stop offset="0" stopColor="#ff8a7a" stopOpacity=".5" /><stop offset="1" stopColor="#ff8a7a" stopOpacity="0" /></radialGradient></defs>
        {W > 0 && [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3], [1, 2]].map(([a, b]) => (
          <line key={`h${a}${b}`} x1={hubs[a][0]} y1={hubs[a][1]} x2={hubs[b][0]} y2={hubs[b][1]} stroke="#ff8a7a" strokeOpacity=".45" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" />
        ))}
        {spokes}{dots}
        {W > 0 && hubs.map((h, i) => (
          <g key={`hub${i}`}>
            <circle cx={h[0]} cy={h[1]} r={hr * 3} fill="url(#g)" opacity={i === active ? 1 : 0.5} />
            <circle cx={h[0]} cy={h[1]} r={hr} fill={i === active ? "#ff8a7a" : "#3d3a8c"} stroke="#fff" strokeWidth="2" />
            <text x={h[0]} y={h[1] + hr + (sm ? 14 : 20)} textAnchor="middle" fill="#f4f2ff" fontSize={sm ? 12 : 15} fontWeight="700" fontFamily="Atkinson Hyperlegible, sans-serif" paintOrder="stroke" stroke="#2b2870" strokeWidth="4" strokeLinejoin="round">{labels[i]}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
