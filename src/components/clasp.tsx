import type { Cause } from "@/lib/shared";

const C = { blue: "#14396b", sun: "#ffc23d", white: "#ffffff" };

// Dois ganchos entrelaçados, como duas mãos que se seguram. `a` vem da esquerda e `b` da direita.
function Hands({ a, b, reach = 0 }: { a: string; b: string; reach?: number }) {
  return (
    <g fill="none" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
      <path stroke={a} d={`M${8 - reach} 14H56A12 12 0 0 1 56 38H25`} />
      <path stroke={b} d={`M${92 + reach} 50H44A12 12 0 0 1 44 26H75`} />
      {/* A mão da esquerda passa por cima neste ponto: é o que faz as duas se prenderem. */}
      <path stroke={a} d="M44 38H25" />
    </g>
  );
}

export function Clasp({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <svg className={className} viewBox="0 6 100 52" aria-hidden="true">
      <Hands a={onDark ? C.white : C.blue} b={C.sun} />
    </svg>
  );
}

// Capa de quem ainda não tem foto: as mesmas mãos, com um par de cores por causa.
const COVERS: Record<Cause, { bg: string; a: string; b: string }> = {
  alimentacao: { bg: "#ffe7ae", a: "#c4472b", b: C.blue },
  criancas: { bg: "#cfe3f8", a: C.blue, b: "#f2a51c" },
  idosos: { bg: "#f6d9d0", a: "#8c3a4f", b: C.blue },
  animais: { bg: "#dcebc9", a: "#2f6b45", b: "#e0932a" },
  "meio-ambiente": { bg: "#c5e6dc", a: "#0f6b62", b: C.sun },
  outras: { bg: "#dfe5f0", a: C.blue, b: C.sun },
};

export function CauseCover({ cause }: { cause: Cause }) {
  const c = COVERS[cause];
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="160" height="100" fill={c.bg} />
      <g transform="translate(20 11.6) scale(1.2)"><Hands a={c.a} b={c.b} reach={40} /></g>
    </svg>
  );
}
