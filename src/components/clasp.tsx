import { MONEY, type Cause } from "@/lib/shared";

const C = { blue: "#14396b", sun: "#ffc23d", white: "#ffffff" };

// Dois ganchos entrelaçados, como duas mãos que se seguram. `a` vem da esquerda e `b` da direita.
function Hands({ a, b }: { a: string; b: string }) {
  return (
    <g fill="none" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
      <path stroke={a} d="M8 14H56A12 12 0 0 1 56 38H25" />
      <path stroke={b} d="M92 50H44A12 12 0 0 1 44 26H75" />
      {/* A mão da esquerda passa por cima neste ponto: é o que faz as duas se prenderem. */}
      <path stroke={a} d="M44 38H25" />
    </g>
  );
}

export function Clasp({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 6 100 52" aria-hidden="true">
      <Hands a={C.blue} b={C.sun} />
    </svg>
  );
}

const HANDS = MONEY
  ? [["Doar tempo", "/?ajuda=tempo#projetos"], ["Doar dinheiro", "/?ajuda=dinheiro#projetos"]]
  : [["Quero ajudar", "#projetos"], ["Tenho um projeto", "/aplicar"]];

/** O símbolo em tamanho grande é o próprio menu: cada mão é um link, com a área de toque no desenho. */
export function HelpHands() {
  const [[helpLabel, helpHref], [projectLabel, projectHref]] = HANDS;
  return (
    <nav className="help-hands" aria-label="Como participar">
      <svg viewBox="0 0 400 200">
        <g fill="none" strokeWidth="46" strokeLinecap="round">
          <a href={helpHref} aria-label={helpLabel}>
            <path className="hand-a arm" stroke={C.white} d="M-900 25H40" />
            <path className="hand-a" stroke={C.white} d="M26 25H250A50 50 0 0 1 250 125H70" />
            <rect className="ring" x="16" y="7" width="200" height="36" rx="12" />
            <text className="hand-a" x="34" y="26" fill={C.blue} aria-hidden="true">{helpLabel}</text>
          </a>
          <a href={projectHref} aria-label={projectLabel}>
            <path className="hand-b arm" stroke={C.sun} d="M1300 175H360" />
            <path className="hand-b" stroke={C.sun} d="M374 175H150A50 50 0 0 1 150 75H330" />
            <rect className="ring" x="174" y="157" width="210" height="36" rx="12" />
            <text className="hand-b" x="366" y="176" textAnchor="end" fill={C.blue} aria-hidden="true">{projectLabel}</text>
          </a>
          {/* A ponta da mão branca passa por cima: mesmo destino, fora da ordem do teclado. */}
          <a href={helpHref} tabIndex={-1} aria-hidden="true"><path className="hand-a" stroke={C.white} d="M160 125H70" /></a>
        </g>
      </svg>
    </nav>
  );
}

// Capa de quem ainda não tem foto: um desenho por causa, com o traço grosso e as duas cores do símbolo.
const COVERS: Record<Cause, { bg: string; a: string; b: string }> = {
  alimentacao: { bg: "#ffe3a1", a: "#c4472b", b: C.blue },
  criancas: { bg: "#cfe3f8", a: C.blue, b: "#f2a51c" },
  idosos: { bg: "#f6d9d0", a: "#8c3a4f", b: C.blue },
  animais: { bg: "#dcebc9", a: "#2f6b45", b: "#e0932a" },
  "meio-ambiente": { bg: "#c5e6dc", a: "#0f6b62", b: C.sun },
  outras: { bg: "#dfe5f0", a: C.blue, b: C.sun },
};

function Drawing({ cause, a, b }: { cause: Cause; a: string; b: string }) {
  switch (cause) {
    case "alimentacao": // panela no fogo, com a concha
      return <>
        <path stroke={b} d="M88 56L108 18A7 7 0 0 1 120 24" />
        <path stroke={a} fill={a} d="M50 50H110V72A8 8 0 0 1 102 80H58A8 8 0 0 1 50 72Z" />
        <path stroke={a} d="M34 54H126" />
        <path stroke={b} strokeWidth="6" d="M58 34C52 28 64 22 58 15M76 34C70 28 82 22 76 15" />
      </>;
    case "criancas": // livro aberto
      return <>
        <path stroke={a} d="M80 82C68 72 48 70 30 74V30C48 26 68 28 80 38V82" />
        <path stroke={b} d="M80 82C92 72 112 70 130 74V30C112 26 92 28 80 38" />
        <path stroke={a} d="M80 38V82" />
        <path stroke={a} strokeWidth="5" d="M44 44C52 43 60 45 66 48M44 57C52 56 60 58 66 61" />
        <path stroke={b} strokeWidth="5" d="M116 44C108 43 100 45 94 48M116 57C108 56 100 58 94 61" />
      </>;
    case "idosos": // cadeira de balanço
      return <>
        <path stroke={b} d="M36 78C60 92 100 92 126 76" />
        <path stroke={a} d="M52 16L64 56H108M66 56L60 84M106 56L110 82" />
        <path stroke={b} d="M60 38H104V54" />
      </>;
    case "animais": // cachorro
      return <>
        <path stroke={b} fill={b} d="M62 28H98A8 8 0 0 1 106 36V56A26 26 0 0 1 54 56V36A8 8 0 0 1 62 28Z" />
        <path stroke={a} strokeWidth="15" d="M58 26C46 30 44 42 46 56M102 26C114 30 116 42 114 56" />
        <path stroke={C.blue} strokeWidth="7" d="M70 44V45M90 44V45" />
        <path stroke={C.blue} strokeWidth="9" d="M77 58H83" />
        <path stroke={C.blue} strokeWidth="4" d="M80 60V66M71 67C73 72 79 72 80 66C81 72 87 72 89 67" />
      </>;
    case "meio-ambiente": // mangue, com as raízes acima da maré
      return <>
        <circle cx="122" cy="26" r="11" fill={b} />
        <path stroke={a} fill={a} d="M56 43A10 10 0 0 1 58 24A22 22 0 0 1 96 24A10 10 0 0 1 100 43Z" />
        <path stroke={a} strokeWidth="8" d="M78 42V84M78 56C64 58 56 68 54 84M78 56C92 58 100 68 102 84M78 62C70 66 67 74 66 84M78 62C86 66 89 74 90 84" />
        <path stroke={C.white} strokeWidth="8" d="M22 88C32 82 40 82 50 88S68 94 78 88S96 82 106 88S126 94 138 88" />
      </>;
    default:
      return <g transform="translate(20 11.6) scale(1.2)"><Hands a={a} b={b} /></g>;
  }
}

export function CauseCover({ cause }: { cause: Cause }) {
  const c = COVERS[cause];
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="160" height="100" fill={c.bg} />
      <g fill="none" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"><Drawing cause={cause} a={c.a} b={c.b} /></g>
    </svg>
  );
}
