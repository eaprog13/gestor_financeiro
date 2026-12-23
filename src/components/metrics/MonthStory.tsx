"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, useMotionTemplate, useMotionValue, useSpring, useTransform, type Variants } from "motion/react";
import * as m from "motion/react-m";
import { ArrowDownRight, ArrowUpRight, Pause, RotateCcw, Sparkles, X } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { Ripple } from "@/components/motion/Ripple";
import { ID_RAIZ_APP } from "@/components/ui/raiz-app";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Tudo o que a revista mostra — calculado no servidor (metricas/page.tsx). */
export type StoryData = {
  mes: string;
  total: number;
  count: number;
  media: number;
  diasDecorridos: number;
  diasSemGastos: number;
  topCategoria: { name: string; icon: string; color: string; total: number; share: number } | null;
  maiorDespesa: { amount: number; categoria: string; icon: string; color: string; data: string; note: string | null } | null;
  vsMesPassado: number | null;
  dia: number;
  projecao: number | null;
  diaSemana: { label: string; total: number } | null;
  orcamento: { percent: number; remaining: number; totalBudget: number; status: "ok" | "risk" | "over" } | null;
  porPessoa: { name: string; total: number; share: number }[];
  conclusao: string | null;
};

const DURACAO_ECRA_S = 6;
const MOLA_SUAVE = { type: "spring", stiffness: 220, damping: 26 } as const;

// ── O cartão na página ────────────────────────────────────────────────────

/**
 * "O teu mês em revista": um cartão que se inclina em 3D a seguir o rato
 * (e encolhe com mola ao toque) e, ao abrir, salta dele uma sequência de
 * ecrãs com os números do mês — um de cada vez, ao estilo "stories".
 */
export function MonthStoryCard({ data }: { data: StoryData }) {
  const [aberta, setAberta] = useState(false);
  const [origem, setOrigem] = useState({ x: 0, y: 0 });
  const [accent, setAccent] = useState("#22c55e");

  // inclinação 3D: posição do rato no cartão (-0,5 … 0,5) → rotação com mola
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-12, 12]), { stiffness: 220, damping: 18 });
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 220, damping: 18 });
  // brilho que acompanha o rato
  const brilhoX = useTransform(px, [-0.5, 0.5], ["0%", "100%"]);
  const brilhoY = useTransform(py, [-0.5, 0.5], ["0%", "100%"]);
  const brilho = useMotionTemplate`radial-gradient(circle at ${brilhoX} ${brilhoY}, rgba(255,255,255,0.22), transparent 55%)`;

  const vazio = data.count === 0;

  return (
    <>
      <m.button
        type="button"
        disabled={vazio}
        onPointerMove={(evento) => {
          if (evento.pointerType !== "mouse") return;
          const caixa = evento.currentTarget.getBoundingClientRect();
          px.set((evento.clientX - caixa.left) / caixa.width - 0.5);
          py.set((evento.clientY - caixa.top) / caixa.height - 0.5);
        }}
        onPointerLeave={() => {
          px.set(0);
          py.set(0);
        }}
        onClick={(evento) => {
          // a revista "salta" do sítio do cartão: guarda o desvio até ao centro do ecrã
          const caixa = evento.currentTarget.getBoundingClientRect();
          setOrigem({
            x: caixa.left + caixa.width / 2 - window.innerWidth / 2,
            y: caixa.top + caixa.height / 2 - window.innerHeight / 2,
          });
          // a cor de destaque do tema (Preferências): o Motion precisa do valor real para animar as cores
          const raiz = document.getElementById(ID_RAIZ_APP);
          const cor = raiz ? getComputedStyle(raiz).getPropertyValue("--accent").trim() : "";
          if (cor) setAccent(cor);
          setAberta(true);
        }}
        whileTap={{ scale: 0.97 }}
        style={{ rotateX, rotateY, transformPerspective: 900 }}
        aria-label={`Abrir a revista de ${data.mes}`}
        className="group relative w-full overflow-hidden rounded-3xl bg-[#0c0d12] p-5 text-left text-white shadow-lg shadow-black/20 outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:opacity-70 sm:p-6"
      >
        <Manchas cores={["var(--accent)", "#8b5cf6", "#f59e0b"]} />
        <m.span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: brilho }} />
        <span className="relative flex items-start justify-between gap-3">
          <span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
              <Sparkles size={13} /> {data.mes}
            </span>
            <span className="mt-2 block text-2xl font-bold leading-tight sm:text-3xl">O teu mês em revista</span>
            <span className="mt-1 block text-sm text-white/70">
              {vazio ? "Aparece quando houver despesas este mês." : "Os números que contam, um de cada vez."}
            </span>
          </span>
          {!vazio && (
            <span className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur transition-colors group-hover:bg-white/25">
              Ver ›
            </span>
          )}
        </span>
        {!vazio && (
          <span className="relative mt-5 flex items-end justify-between gap-3">
            <span className="text-3xl font-bold tabular-nums sm:text-4xl">{formatCurrency(data.total)}</span>
            <span className="text-right text-xs text-white/60">
              {data.count} {data.count === 1 ? "registo" : "registos"}
              <br />
              {data.topCategoria ? `sobretudo ${data.topCategoria.name}` : null}
            </span>
          </span>
        )}
        <Ripple color="rgba(255,255,255,0.6)" />
      </m.button>

      <StoryDialog data={data} aberta={aberta} onAbertaChange={setAberta} origem={origem} accent={accent} />
    </>
  );
}

/** Manchas de cor desfocadas que derivam devagar ao fundo (CSS, ".mancha-*" em globals.css). */
function Manchas({ cores }: { cores: [string, string, string] }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {cores.map((cor, i) => (
        <m.span
          key={i}
          animate={{ backgroundColor: cor }}
          transition={{ duration: 0.9, ease: "easeInOut" }}
          className={cn(
            "absolute rounded-full opacity-60 blur-3xl",
            i === 0 && "mancha-1 -left-1/4 -top-1/3 h-[80%] w-[80%]",
            i === 1 && "mancha-2 -right-1/4 top-1/4 h-[70%] w-[70%]",
            i === 2 && "mancha-3 -bottom-1/3 left-1/4 h-[60%] w-[60%]",
          )}
        />
      ))}
    </span>
  );
}

// ── Os ecrãs ──────────────────────────────────────────────────────────────

type Ecra = { id: string; cores: [string, string, string]; conteudo: ReactNode };

const entrar: Variants = {
  inicio: { opacity: 0, y: 24, filter: "blur(8px)" },
  fim: { opacity: 1, y: 0, filter: "blur(0px)", transition: MOLA_SUAVE },
};

function Kicker({ children }: { children: ReactNode }) {
  return (
    <m.p variants={entrar} className="text-xs font-semibold uppercase tracking-[0.2em] text-white/65">
      {children}
    </m.p>
  );
}

function Grande({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <m.div variants={entrar} className={cn("text-5xl font-black leading-none tracking-tight tabular-nums sm:text-6xl", className)}>
      {children}
    </m.div>
  );
}

function Texto({ children }: { children: ReactNode }) {
  return (
    <m.p variants={entrar} className="max-w-xs text-base leading-snug text-white/80">
      {children}
    </m.p>
  );
}

function construirEcras(data: StoryData, accent: string, onRever: () => void, onFechar: () => void): Ecra[] {
  const ecras: Ecra[] = [
    {
      id: "inicio",
      cores: [accent, "#8b5cf6", "#0ea5e9"],
      conteudo: (
        <>
          <Kicker>{data.mes}</Kicker>
          <m.h2 variants={entrar} className="text-3xl font-bold leading-tight">
            Este mês já gastaste
          </m.h2>
          <Grande>
            <AnimatedNumber value={data.total} from={0} />
          </Grande>
          <Texto>
            em <strong className="text-white">{data.count}</strong> {data.count === 1 ? "registo" : "registos"} — em média{" "}
            <strong className="text-white">{formatCurrency(data.media)}</strong> cada.
          </Texto>
        </>
      ),
    },
  ];

  if (data.topCategoria) {
    const c = data.topCategoria;
    ecras.push({
      id: "categoria",
      cores: [c.color, accent, "#f59e0b"],
      conteudo: (
        <>
          <Kicker>A categoria do mês</Kicker>
          <m.div
            variants={{
              inicio: { scale: 0.3, rotate: -25, opacity: 0 },
              fim: { scale: 1, rotate: 0, opacity: 1, transition: { type: "spring", stiffness: 260, damping: 14 } },
            }}
            className="rounded-full bg-white p-1 shadow-2xl"
          >
            <CategoryIcon icon={c.icon} color={c.color} size={38} />
          </m.div>
          <Grande className="text-4xl sm:text-5xl">{c.name}</Grande>
          <Texto>
            <strong className="text-white">{formatCurrency(c.total)}</strong> — {c.share.toFixed(0)}% de tudo o que gastaste este mês.
          </Texto>
        </>
      ),
    });
  }

  if (data.maiorDespesa) {
    const d = data.maiorDespesa;
    ecras.push({
      id: "maior",
      cores: ["#f59e0b", d.color, "#ef4444"],
      conteudo: (
        <>
          <Kicker>A maior despesa</Kicker>
          <Grande>
            <AnimatedNumber value={d.amount} from={0} />
          </Grande>
          <m.div variants={entrar} className="flex items-center gap-2 rounded-full bg-white/12 py-1.5 pl-1.5 pr-4 backdrop-blur">
            <span className="rounded-full bg-white p-0.5">
              <CategoryIcon icon={d.icon} color={d.color} size={12} />
            </span>
            <span className="text-sm font-medium">{d.categoria}</span>
          </m.div>
          <Texto>
            {d.data}
            {d.note ? ` · “${d.note}”` : ""}
          </Texto>
        </>
      ),
    });
  }

  if (data.vsMesPassado !== null) {
    const subiu = data.vsMesPassado > 0;
    const Seta = subiu ? ArrowUpRight : ArrowDownRight;
    ecras.push({
      id: "ritmo",
      cores: subiu ? ["#ef4444", "#f59e0b", accent] : [accent, "#14b8a6", "#0ea5e9"],
      conteudo: (
        <>
          <Kicker>Face ao mês passado, até dia {data.dia}</Kicker>
          <Grande className="flex items-center gap-2">
            <Seta className={subiu ? "text-red-300" : "text-emerald-300"} size={56} strokeWidth={2.5} />
            {Math.abs(data.vsMesPassado).toFixed(0)}%
          </Grande>
          <Texto>{subiu ? "Estás a gastar mais do que à mesma altura do mês passado." : "Estás a gastar menos do que à mesma altura do mês passado. Boa!"}</Texto>
          {data.projecao !== null && (
            <m.p variants={entrar} className="rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/85 backdrop-blur">
              Ao ritmo atual, fechas o mês em <strong className="text-white">{formatCurrency(data.projecao)}</strong>.
            </m.p>
          )}
        </>
      ),
    });
  }

  ecras.push({
    id: "habitos",
    cores: ["#0ea5e9", "#8b5cf6", accent],
    conteudo: (
      <>
        <Kicker>Hábitos</Kicker>
        <Grande>
          <AnimatedNumber value={data.diasSemGastos} from={0} format="inteiro" />
        </Grande>
        <Texto>
          {data.diasSemGastos === 1 ? "dia" : "dias"} sem gastar nada, em {data.diasDecorridos} dias do mês.
        </Texto>
        {data.diaSemana && (
          <m.p variants={entrar} className="rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/85 backdrop-blur">
            O dia mais caro da semana é o <strong className="text-white">{data.diaSemana.label}</strong> —{" "}
            {formatCurrency(data.diaSemana.total)} este mês.
          </m.p>
        )}
      </>
    ),
  });

  if (data.orcamento) {
    const o = data.orcamento;
    const cor = o.status === "over" ? "#ef4444" : o.status === "risk" ? "#f59e0b" : accent;
    ecras.push({
      id: "orcamento",
      cores: [cor, "#8b5cf6", "#0ea5e9"],
      conteudo: (
        <>
          <Kicker>Orçamento</Kicker>
          <m.div variants={entrar}>
            <Anel percent={o.percent} cor={cor} />
          </m.div>
          <Texto>
            {o.remaining >= 0 ? (
              <>
                Ainda tens <strong className="text-white">{formatCurrency(o.remaining)}</strong> de{" "}
                {formatCurrency(o.totalBudget)} para o resto do mês.
              </>
            ) : (
              <>
                Já passaste o orçamento em <strong className="text-white">{formatCurrency(-o.remaining)}</strong>.
              </>
            )}
          </Texto>
        </>
      ),
    });
  }

  if (data.porPessoa.length > 1) {
    ecras.push({
      id: "pessoas",
      cores: ["#ec4899", "#8b5cf6", accent],
      conteudo: (
        <>
          <Kicker>Quem registou o quê</Kicker>
          <m.div variants={entrar} className="flex w-full max-w-xs flex-col gap-4">
            {data.porPessoa.map((pessoa, i) => (
              <div key={pessoa.name}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{pessoa.name}</span>
                  <span className="tabular-nums text-white/75">{formatCurrency(pessoa.total)}</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/15">
                  <m.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(pessoa.share, 2)}%` }}
                    transition={{ ...MOLA_SUAVE, delay: 0.35 + i * 0.12 }}
                    className="h-full rounded-full bg-white"
                  />
                </div>
              </div>
            ))}
          </m.div>
        </>
      ),
    });
  }

  ecras.push({
    id: "fim",
    cores: [accent, "#f59e0b", "#ec4899"],
    conteudo: (
      <>
        <Kicker>Em resumo</Kicker>
        <m.h2 variants={entrar} className="text-3xl font-bold leading-tight">
          {data.conclusao ?? "Um mês a seguir de perto. Continua a registar!"}
        </m.h2>
        <m.div variants={entrar} data-sem-toque className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={onRever}
            className="relative inline-flex items-center gap-1.5 overflow-hidden rounded-full bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur transition-colors hover:bg-white/25"
          >
            <RotateCcw size={15} /> Rever
            <Ripple color="rgba(255,255,255,0.6)" />
          </button>
          <button
            type="button"
            onClick={onFechar}
            className="relative inline-flex items-center overflow-hidden rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition-transform active:scale-95"
          >
            Fechar
            <Ripple />
          </button>
        </m.div>
      </>
    ),
  });

  return ecras;
}

/** Anel de progresso do orçamento (SVG): desenha-se até à percentagem usada. */
function Anel({ percent, cor }: { percent: number; cor: string }) {
  const visivel = Math.min(percent, 100) / 100;
  return (
    <div className="relative h-44 w-44">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="9" />
        <m.circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={cor}
          strokeWidth="9"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: visivel }}
          transition={{ ...MOLA_SUAVE, delay: 0.3 }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black tabular-nums">
          <AnimatedNumber value={percent} from={0} format="percentagem" />
        </span>
        <span className="text-xs text-white/65">usado</span>
      </span>
    </div>
  );
}

// ── A revista (ecrã inteiro) ──────────────────────────────────────────────

/**
 * Transição entre ecrãs como as faces de um cubo: o ecrã novo roda a partir
 * da aresta do lado de onde vem, o antigo roda para fora pela aresta oposta.
 * "d" = direção (+1 avançar, -1 recuar).
 */
const cubo: Variants = {
  entra: (d: number) => ({ rotateY: d > 0 ? 75 : -75, x: d > 0 ? "100%" : "-100%", originX: d > 0 ? 0 : 1, opacity: 0.4 }),
  centro: { rotateY: 0, x: "0%", opacity: 1 },
  sai: (d: number) => ({ rotateY: d > 0 ? -75 : 75, x: d > 0 ? "-100%" : "100%", originX: d > 0 ? 1 : 0, opacity: 0.4 }),
};

function StoryDialog({
  data,
  aberta,
  onAbertaChange,
  origem,
  accent,
}: {
  data: StoryData;
  aberta: boolean;
  onAbertaChange: (aberta: boolean) => void;
  origem: { x: number; y: number };
  accent: string;
}) {
  const [atual, setAtual] = useState(0);
  const [direcao, setDirecao] = useState(1);
  const [pausado, setPausado] = useState(false);
  const arrastou = useRef(false);

  const fechar = useCallback(() => onAbertaChange(false), [onAbertaChange]);
  const rever = useCallback(() => {
    setDirecao(-1);
    setAtual(0);
  }, []);
  const ecras = construirEcras(data, accent, rever, fechar);
  const ultimo = ecras.length - 1;
  const ecra = ecras[Math.min(atual, ultimo)]!;

  const ir = useCallback(
    (passo: 1 | -1) => {
      setDirecao(passo);
      setAtual((i) => Math.min(Math.max(i + passo, 0), ultimo));
    },
    [ultimo],
  );

  return (
    <Dialog.Root
      open={aberta}
      onOpenChange={(aberto) => {
        if (aberto) {
          setAtual(0);
          setDirecao(1);
        }
        onAbertaChange(aberto);
      }}
    >
      <AnimatePresence>
        {aberta && (
          <Dialog.Portal forceMount container={typeof document === "undefined" ? undefined : document.getElementById(ID_RAIZ_APP)}>
            <Dialog.Overlay asChild forceMount>
              <m.div
                className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onKeyDown={(evento) => {
                if (evento.key === "ArrowRight") ir(1);
                if (evento.key === "ArrowLeft") ir(-1);
              }}
            >
              <div className="fixed inset-0 z-50 flex items-center justify-center outline-none sm:p-6" style={{ perspective: 1600 }}>
                {/* salta do cartão: começa pequeno, inclinado e no sítio dele, e abre-se no centro */}
                <m.div
                  initial={{ x: origem.x, y: origem.y, scale: 0.3, rotateX: 40, rotateY: -25, opacity: 0 }}
                  animate={{ x: 0, y: 0, scale: 1, rotateX: 0, rotateY: 0, opacity: 1 }}
                  exit={{ x: origem.x, y: origem.y, scale: 0.3, rotateX: -30, rotateY: 20, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 190, damping: 22 }}
                  className="relative h-dvh w-full overflow-hidden bg-[#0b0c10] text-white shadow-2xl sm:h-[min(46rem,92vh)] sm:max-w-sm sm:rounded-[2rem]"
                >
                  <Dialog.Title className="sr-only">O teu mês em revista — {data.mes}</Dialog.Title>
                  <Manchas cores={ecra.cores} />

                  {/* barras de progresso: uma por ecrã; a do atual enche em DURACAO_ECRA_S e avança */}
                  <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
                    {ecras.map((e, i) => (
                      <div key={e.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                        {/* já vistos, e o último (não avança sozinho: fica à espera de "Fechar") */}
                        {(i < atual || (i === atual && i === ultimo)) && <div className="h-full w-full bg-white" />}
                        {i === atual && i !== ultimo && (
                          <div
                            key={`${e.id}-${atual}`}
                            className="historia-progresso h-full bg-white"
                            style={{
                              animationDuration: `${DURACAO_ECRA_S}s`,
                              animationPlayState: pausado ? "paused" : "running",
                            }}
                            onAnimationEnd={() => ir(1)}
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-[calc(max(1rem,env(safe-area-inset-top))+0.75rem)]">
                    <span className="text-xs font-semibold text-white/70">
                      {atual + 1} / {ecras.length}
                      {pausado && (
                        <span className="ml-2 inline-flex items-center gap-1">
                          <Pause size={11} /> em pausa
                        </span>
                      )}
                    </span>
                    <Dialog.Close
                      aria-label="Fechar"
                      className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white/15 backdrop-blur transition-colors hover:bg-white/25"
                    >
                      <X size={18} />
                      <Ripple color="rgba(255,255,255,0.6)" />
                    </Dialog.Close>
                  </div>

                  {/* Ecrãs: tocar à esquerda recua, à direita avança; deslizar também;
                      manter carregado pausa. */}
                  <div
                    className="absolute inset-0 [transform-style:preserve-3d]"
                    style={{ perspective: 1200 }}
                    onPointerDown={() => setPausado(true)}
                    onPointerUp={() => setPausado(false)}
                    onPointerCancel={() => setPausado(false)}
                    onPointerLeave={() => setPausado(false)}
                    onClick={(evento) => {
                      if (arrastou.current) {
                        arrastou.current = false;
                        return;
                      }
                      if ((evento.target as HTMLElement).closest("[data-sem-toque]")) return;
                      const caixa = evento.currentTarget.getBoundingClientRect();
                      ir(evento.clientX - caixa.left < caixa.width * 0.3 ? -1 : 1);
                    }}
                  >
                    <AnimatePresence initial={false} custom={direcao}>
                      <m.section
                        key={ecra.id}
                        custom={direcao}
                        variants={cubo}
                        initial="entra"
                        animate="centro"
                        exit="sai"
                        transition={{ type: "spring", stiffness: 240, damping: 30 }}
                        drag="x"
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.25}
                        onDragStart={() => {
                          arrastou.current = true;
                        }}
                        onDragEnd={(_evento, info) => {
                          if (info.offset.x < -60) ir(1);
                          else if (info.offset.x > 60) ir(-1);
                        }}
                        className="absolute inset-0 flex [backface-visibility:hidden] items-center px-7 pt-20 pb-[max(2.5rem,env(safe-area-inset-bottom))]"
                      >
                        <m.div
                          initial="inicio"
                          animate="fim"
                          variants={{ fim: { transition: { staggerChildren: 0.09, delayChildren: 0.18 } } }}
                          className="flex w-full flex-col items-start gap-4"
                        >
                          {ecra.conteudo}
                        </m.div>
                      </m.section>
                    </AnimatePresence>
                  </div>
                </m.div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
