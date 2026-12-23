"use client";

import { useId, useState } from "react";
import * as m from "motion/react-m";
import clsx from "clsx";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { MOLA } from "@/components/ui/pressable";
import { formatCurrency } from "@/lib/format";
import type { SeriesPoint } from "@/lib/metrics";

/**
 * Gráfico de barras para totais por período (diário/semanal/mensal/anual, e
 * comparação ano a ano via `value2`).
 *
 * O valor da barra escolhida aparece SEMPRE por cima do gráfico — por
 * defeito o período atual (a última barra). Passar o rato, tocar ou focar
 * com o teclado escolhe outra. Antes o valor só aparecia num tooltip de
 * hover, que no telemóvel (onde a app é mais usada) não existe.
 *
 * `heat`: colore cada barra por magnitude relativa ao resto da série — verde
 * (--accent, o mais baixo) a vermelho (--danger, o mais alto), passando por
 * dourado (--flag) a meio. Mutuamente exclusivo com `legend` (aí a cor
 * identifica "este ano" vs. "ano passado").
 * `average`: linha de referência tracejada na média do período.
 */
export function BarChart({
  data,
  legend,
  heat = false,
  average,
}: {
  data: SeriesPoint[];
  legend?: [primary: string, comparison: string];
  heat?: boolean;
  average?: number;
}) {
  const ultimo = data.length - 1;
  const [ativo, setAtivo] = useState(ultimo);
  // um id por gráfico: a marca da barra ativa (layoutId) não pode saltar de um gráfico para outro
  const idMarca = `barra-ativa-${useId()}`;
  const ponto = data[ativo] ?? data[ultimo];

  const max = Math.max(1, ...data.flatMap((point) => [point.value, point.value2 ?? 0]));
  const hasComparison = data.some((point) => point.value2 !== undefined);
  const values = data.map((point) => point.value).filter((value) => value > 0);
  const min = values.length > 0 ? Math.min(...values) : 0;
  const showHeat = heat && !hasComparison;
  const averageHeightPercent =
    average !== undefined && average > 0 ? Math.min(barHeight(average, max), 100) : undefined;
  const vsMedia = ponto && average !== undefined && average > 0 ? ((ponto.value - average) / average) * 100 : null;

  return (
    <div>
      {/* Valor em destaque — aria-live para quem navega com leitor de ecrã ouvir a barra escolhida */}
      {ponto && (
        <div aria-live="polite" className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-xs font-medium text-foreground-muted">{ponto.detail ?? ponto.label}</span>
          <span className="flex items-baseline gap-2">
            {/* conta até ao valor da barra escolhida em vez de saltar */}
            <AnimatedNumber value={ponto.value} className="text-lg font-semibold tabular-nums" />
            {hasComparison && legend && (
              <span className="text-xs text-foreground-muted tabular-nums">
                {legend[1]}: {formatCurrency(ponto.value2 ?? 0)}
              </span>
            )}
            {vsMedia !== null && Math.abs(vsMedia) >= 1 && (
              <span className={clsx("text-xs font-medium", vsMedia > 0 ? "text-danger" : "text-accent")}>
                {vsMedia > 0 ? "+" : ""}
                {vsMedia.toFixed(0)}% vs média
              </span>
            )}
          </span>
        </div>
      )}

      <div
        className="relative flex h-28 items-end gap-1 sm:gap-1.5"
        // ao sair do gráfico volta ao período atual
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setAtivo(ultimo);
        }}
      >
        {averageHeightPercent !== undefined && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-foreground-muted/50"
            // 1.25rem = rótulo por baixo de cada barra (h-3.5 + mt-1.5): a média mede-se só na zona das barras
            style={{ bottom: `calc(1.25rem + (100% - 1.25rem) * ${averageHeightPercent / 100})` }}
          />
        )}
        {data.map((point, index) => {
          const selecionada = index === ativo;
          return (
            <m.button
              key={`${point.label}-${index}`}
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={MOLA}
              aria-pressed={selecionada}
              aria-label={`${point.detail ?? point.label}: ${formatCurrency(point.value)}${
                point.value2 !== undefined && legend ? `, ${legend[1]}: ${formatCurrency(point.value2)}` : ""
              }`}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setAtivo(index);
              }}
              onClick={() => setAtivo(index)}
              onFocus={() => setAtivo(index)}
              className="group relative flex h-full flex-1 flex-col justify-end rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <span className="flex min-h-0 flex-1 items-end gap-0.5">
                {hasComparison && (
                  <span
                    className="barra-cresce-vertical block min-h-0 flex-1 rounded-t-[3px] bg-foreground-muted/30"
                    style={{ height: `${barHeight(point.value2 ?? 0, max)}%`, animationDelay: `${index * 20}ms` }}
                  />
                )}
                <span
                  className={clsx(
                    "barra-cresce-vertical block min-h-0 flex-1 rounded-t-[3px] bg-accent transition-[opacity,filter] duration-200",
                    selecionada ? "opacity-100 brightness-110" : "opacity-75 group-hover:opacity-100",
                  )}
                  style={{
                    height: `${barHeight(point.value, max)}%`,
                    animationDelay: `${index * 20}ms`,
                    backgroundColor: showHeat ? heatColor(point.value, min, max) : undefined,
                  }}
                />
              </span>
              <span
                className={clsx(
                  "mt-1.5 block h-3.5 truncate text-center text-[10px] leading-none transition-colors",
                  selecionada ? "font-semibold text-foreground" : "text-foreground-muted",
                )}
              >
                {point.label}
              </span>
              {/* marca da barra escolhida: desliza (mola) de barra para barra */}
              {selecionada && (
                <m.span
                  layoutId={idMarca}
                  transition={MOLA}
                  aria-hidden
                  // centrada com margens e não com translate: o Motion usa o transform para a animar
                  className="absolute inset-x-0 -bottom-1.5 mx-auto h-1 w-4 rounded-full bg-accent"
                />
              )}
            </m.button>
          );
        })}
      </div>

      {(legend || showHeat) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted">
          {legend ? (
            <>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                {legend[0]}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-foreground-muted/30" />
                {legend[1]}
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                Menor
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-danger" />
                Maior
              </span>
              {averageHeightPercent !== undefined && (
                <span className="flex items-center gap-1.5">
                  <span className="h-0 w-2.5 border-t-2 border-dashed border-foreground-muted" />
                  Média
                </span>
              )}
            </>
          )}
          <span className="ml-auto hidden text-[11px] sm:inline">Passa o rato ou toca numa barra</span>
          <span className="ml-auto text-[11px] sm:hidden">Toca numa barra</span>
        </div>
      )}
    </div>
  );
}

function barHeight(value: number, max: number) {
  if (value <= 0) return 0;
  return Math.max((value / max) * 100, 3);
}

/** Verde (--accent) → dourado (--flag) → vermelho (--danger), consoante a
 * posição de `value` entre o mínimo e o máximo da série. `color-mix` lê as
 * custom properties diretamente, por isso o gradiente já sai correto em
 * qualquer tema/cor de destaque. */
function heatColor(value: number, min: number, max: number) {
  if (value <= 0 || max <= min) return "var(--accent)";
  const t = Math.min(Math.max((value - min) / (max - min), 0), 1);
  if (t <= 0.5) {
    const p = (t / 0.5) * 100;
    return `color-mix(in oklch, var(--flag) ${p}%, var(--accent) ${100 - p}%)`;
  }
  const p = ((t - 0.5) / 0.5) * 100;
  return `color-mix(in oklch, var(--danger) ${p}%, var(--flag) ${100 - p}%)`;
}
