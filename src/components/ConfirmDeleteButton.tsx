"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import clsx from "clsx";

/**
 * Apagar com dois toques no MESMO botão: o primeiro transforma o caixote em
 * "Confirmar?" (durante 3 s), o segundo apaga. Substitui as caixas nativas
 * confirm()/alert() — que no telemóvel tapam o ecrã e não seguem o tema da
 * app — por uma confirmação no próprio sítio onde se tocou.
 */
export function ConfirmDeleteButton({
  label,
  onConfirm,
}: {
  /** O que se apaga, para o leitor de ecrã ("Apagar categoria: Lazer"). */
  label: string;
  onConfirm: () => Promise<void>;
}) {
  const [confirmar, setConfirmar] = useState(false);
  const [aApagar, iniciar] = useTransition();

  useEffect(() => {
    if (!confirmar) return;
    const temporizador = setTimeout(() => setConfirmar(false), 3000);
    return () => clearTimeout(temporizador);
  }, [confirmar]);

  return (
    <button
      type="button"
      disabled={aApagar}
      onClick={() => {
        if (!confirmar) {
          setConfirmar(true);
          return;
        }
        setConfirmar(false);
        iniciar(onConfirm);
      }}
      aria-label={confirmar ? `Confirmar: ${label}` : label}
      className={clsx(
        "shrink-0 rounded-lg p-2 text-xs font-semibold transition-all disabled:opacity-50",
        confirmar
          ? "animate-selo bg-danger/10 px-2.5 text-danger"
          : "text-foreground-muted hover:bg-surface-muted hover:text-danger",
      )}
    >
      {confirmar ? "Confirmar?" : <Trash2 size={14} />}
    </button>
  );
}
