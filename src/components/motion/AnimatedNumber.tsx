"use client";

import { useLayoutEffect, useRef } from "react";
import { formatCurrency } from "@/lib/format";

const FORMATOS = {
  moeda: formatCurrency,
  inteiro: (valor: number) => String(Math.round(valor)),
  percentagem: (valor: number) => `${Math.round(valor)}%`,
} as const;

const DURACAO_MS = 650;

/** Desacelera no fim — o número "assenta" no valor final. */
function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

/** Muda o PRÓPRIO nó de texto que o React criou — trocar o textContent
 * substituía-o por outro, e as renderizações seguintes do React passavam a
 * escrever num nó que já não está no ecrã. */
function escrever(elemento: HTMLElement, texto: string) {
  const no = elemento.firstChild;
  if (no && no.nodeType === Node.TEXT_NODE) no.nodeValue = texto;
  else elemento.textContent = texto;
}

/**
 * Um total que, quando muda (registaste uma despesa, apagaste outra), conta
 * do valor antigo até ao novo em vez de saltar — confirma a mudança sem
 * ser preciso ler o aviso. Na primeira renderização mostra logo o valor
 * certo (vem já do servidor, sem piscar a partir de zero).
 *
 * Escreve diretamente no texto do elemento em cada frame (sem re-render do
 * React a 60 fps). Quem pede menos movimento vê o valor novo de imediato.
 */
export function AnimatedNumber({
  value,
  format = "moeda",
  from,
  className,
}: {
  value: number;
  format?: keyof typeof FORMATOS;
  /** Ao aparecer, conta a partir deste valor (ex.: 0) — para ecrãs que entram
   * já no browser (a revista do mês). Sem ele, mostra logo o valor certo. */
  from?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const anterior = useRef(from ?? value);
  const formatar = FORMATOS[format];

  // useLayoutEffect: corre antes de o browser pintar — com useEffect via-se
  // um frame do valor final antes de a contagem começar.
  useLayoutEffect(() => {
    const elemento = ref.current;
    const de = anterior.current;
    anterior.current = value;
    if (!elemento || de === value) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      escrever(elemento, formatar(value));
      return;
    }

    // o React já escreveu o valor novo: volta ao antigo antes de pintar e conta a partir daí
    escrever(elemento, formatar(de));
    let frame = 0;
    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = Math.min((agora - inicio) / DURACAO_MS, 1);
      escrever(elemento, formatar(de + (value - de) * easeOutCubic(t)));
      if (t < 1) frame = requestAnimationFrame(passo);
    };
    frame = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(frame);
      escrever(elemento, formatar(value));
    };
  }, [value, formatar]);

  return (
    <span ref={ref} className={className}>
      {formatar(value)}
    </span>
  );
}
