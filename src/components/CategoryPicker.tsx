"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { MOLA, Pressable } from "@/components/ui/pressable";
import { cn } from "@/lib/utils";
import type { Category } from "@/core/types";

/**
 * Escolher uma categoria: um botão com a categoria atual (ícone + nome) que,
 * ao tocar, abre uma GRELHA com todas — vê-se tudo de uma vez e escolhe-se
 * com um toque. Substitui a fila que deslizava na horizontal (no computador
 * obrigava a andar com as setas) e os <select> sem ícones.
 *
 * - "inline": a grelha abre no próprio sítio, a empurrar o resto para baixo
 *   (dentro das folhas, onde um menu flutuante ficaria cortado);
 * - "dropdown": abre por cima do conteúdo, como um menu (barras de filtros).
 *
 * Escreve o valor num <input type="hidden" name={name}>, por isso funciona
 * dentro de qualquer formulário (Server Actions ou o <Form> do Next).
 */
export function CategoryPicker({
  categories,
  name,
  defaultValue = "",
  allLabel,
  variant = "inline",
  label = "Categoria",
  submitOnChange = false,
  className,
}: {
  categories: Category[];
  name: string;
  defaultValue?: string;
  /** Com texto: acrescenta a opção "todas" (valor vazio) — para filtros. */
  allLabel?: string;
  variant?: "inline" | "dropdown";
  label?: string;
  /** Filtros: escolher já submete o formulário (sem carregar em "Filtrar"). */
  submitOnChange?: boolean;
  className?: string;
}) {
  const [valor, setValor] = useState(defaultValue);
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const idLista = useId();
  const escolhida = categories.find((category) => category.id === valor) ?? null;

  // menu flutuante: fecha ao tocar fora ou com Esc
  useEffect(() => {
    if (!aberto) return;
    const aoTocarFora = (evento: PointerEvent) => {
      if (variant === "dropdown" && !raiz.current?.contains(evento.target as Node)) setAberto(false);
    };
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.stopPropagation(); // dentro de uma folha, o Esc fecha só o seletor
        setAberto(false);
      }
    };
    document.addEventListener("pointerdown", aoTocarFora);
    document.addEventListener("keydown", aoTeclar, true);
    return () => {
      document.removeEventListener("pointerdown", aoTocarFora);
      document.removeEventListener("keydown", aoTeclar, true);
    };
  }, [aberto, variant]);

  function escolher(id: string) {
    setValor(id);
    setAberto(false);
    if (submitOnChange && campo.current) {
      // o estado só chega ao <input> na próxima renderização: escreve-se já
      // à mão, para o formulário seguir com o valor novo
      campo.current.value = id;
      campo.current.form?.requestSubmit();
    }
  }

  const opcoes = [
    ...(allLabel !== undefined ? [{ id: "", nome: allLabel, category: null as Category | null }] : []),
    ...categories.map((category) => ({ id: category.id, nome: category.name, category })),
  ];

  const grelha = (
    <div
      id={idLista}
      role="listbox"
      aria-label={label}
      className={cn("grid gap-1.5", variant === "dropdown" ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4")}
    >
      {opcoes.map((opcao, indice) => {
        const ativa = opcao.id === valor;
        return (
          <m.div
            key={opcao.id || "todas"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            // entram em cascata curta (no máximo ~0,2 s no total)
            transition={{ ...MOLA, delay: Math.min(indice, 12) * 0.015 }}
          >
            <Pressable
              type="button"
              role="option"
              aria-selected={ativa}
              onClick={() => escolher(opcao.id)}
              ripple={opcao.category?.color}
              className={cn(
                "flex w-full flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2.5 text-center transition-colors duration-200",
                ativa
                  ? "border-accent bg-accent/10"
                  : "border-transparent bg-surface-muted hover:border-accent/40 hover:bg-surface-hover",
              )}
            >
              {ativa && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Check size={10} strokeWidth={3} />
                </span>
              )}
              {opcao.category ? (
                <CategoryIcon icon={opcao.category.icon} color={opcao.category.color} size={15} />
              ) : (
                <span className="flex h-[1.78rem] w-[1.78rem] items-center justify-center rounded-full bg-surface text-foreground-muted">
                  <LayoutGrid size={14} />
                </span>
              )}
              <span className="line-clamp-2 text-[11px] font-medium leading-tight">{opcao.nome}</span>
            </Pressable>
          </m.div>
        );
      })}
    </div>
  );

  return (
    <div ref={raiz} className={cn("relative", className)}>
      <input ref={campo} type="hidden" name={name} value={valor} />
      <span className="mb-1 block text-xs font-medium text-foreground-muted">{label}</span>
      <Pressable
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={idLista}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl border bg-surface px-3 py-2 text-left text-sm transition-colors duration-200 hover:border-accent/50",
          aberto ? "border-accent" : "border-border",
        )}
      >
        {escolhida ? (
          <CategoryIcon icon={escolhida.icon} color={escolhida.color} size={13} />
        ) : (
          <span className="flex h-[1.55rem] w-[1.55rem] items-center justify-center rounded-full bg-surface-muted text-foreground-muted">
            <LayoutGrid size={13} />
          </span>
        )}
        <span className={cn("min-w-0 flex-1 truncate font-medium", !escolhida && !allLabel && "text-foreground-muted")}>
          {escolhida?.name ?? allLabel ?? "Escolhe uma categoria"}
        </span>
        <m.span animate={{ rotate: aberto ? 180 : 0 }} transition={MOLA} className="text-foreground-muted">
          <ChevronDown size={16} />
        </m.span>
      </Pressable>

      <AnimatePresence initial={false}>
        {aberto &&
          (variant === "inline" ? (
            <m.div
              key="grelha"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ ...MOLA, opacity: { duration: 0.15 } }}
              className="overflow-hidden"
            >
              <div className="pt-2">{grelha}</div>
            </m.div>
          ) : (
            <m.div
              key="menu"
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={MOLA}
              style={{ transformOrigin: "top left" }}
              className="absolute left-0 top-full z-40 mt-2 max-h-80 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-xl"
            >
              {grelha}
            </m.div>
          ))}
      </AnimatePresence>
    </div>
  );
}
