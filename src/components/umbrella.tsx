import type { Cause } from "@/lib/bora";

const C = { red: "#d4351c", yellow: "#ffc629", green: "#0b7a50", blue: "#1458b8" };

export function Umbrella({ className }: { className?: string }) {
  const colors = [C.red, "#fff", C.green, C.blue, C.red, "#fff", C.green, C.blue];
  return (
    <svg className={className} viewBox="-50 -50 100 100" aria-hidden="true">
      <Segments r={49} colors={colors} />
    </svg>
  );
}

function Segments({ r, colors }: { r: number; colors: string[] }) {
  const step = (2 * Math.PI) / colors.length;
  const at = (i: number) => `${(r * Math.sin(i * step)).toFixed(2)} ${(-r * Math.cos(i * step)).toFixed(2)}`;
  return colors.map((fill, i) => <path key={i} d={`M0 0L${at(i)}A${r} ${r} 0 0 1 ${at(i + 1)}Z`} fill={fill} />);
}

// Capa de quem ainda não tem foto: uma sombrinha de frevo por causa.
const COVERS: Record<Cause, { bg: string; colors: string[]; x: number; y: number; turn: number }> = {
  alimentacao: { bg: C.yellow, colors: [C.red, "#fff"], x: 118, y: 74, turn: 0 },
  criancas: { bg: "#8cc8f5", colors: [C.yellow, C.red, "#fff"], x: 40, y: 82, turn: 12 },
  idosos: { bg: "#f7b7a6", colors: [C.blue, "#fff"], x: 80, y: 104, turn: 22 },
  animais: { bg: "#bfe3a8", colors: [C.green, C.yellow], x: 130, y: 30, turn: 8 },
  "meio-ambiente": { bg: "#9adcc4", colors: [C.green, "#fff", C.blue], x: 34, y: 24, turn: 0 },
  outras: { bg: "#d9dff0", colors: [C.red, C.yellow, C.green, C.blue], x: 80, y: 50, turn: 0 },
};

export function CauseCover({ cause }: { cause: Cause }) {
  const c = COVERS[cause];
  const colors = Array.from({ length: 12 }, (_, i) => c.colors[i % c.colors.length]);
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="160" height="100" fill={c.bg} />
      <g transform={`translate(${c.x} ${c.y}) rotate(${c.turn})`}>
        <Segments r={62} colors={colors} />
        <circle r="5" fill="#17203a" />
      </g>
    </svg>
  );
}
