"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { Trash2, X } from "lucide-react";
import clsx from "clsx";
import { deleteExpense, restoreExpense, updateExpense } from "@/app/actions";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/feedback/Toaster";
import { formatCurrency, toDateInputValue } from "@/lib/format";
import type { Category } from "@/core/types";

/**
 * Editar (e apagar) uma despesa: tocar numa linha de qualquer lista abre
 * esta folha — no telemóvel sobe do fundo, no computador aparece ao centro.
 * Uma só <dialog> por página (no layout), em vez de um formulário escondido
 * em cada linha: as listas continuam leves e o foco/Esc/fundo escurecido
 * vêm de graça do <dialog> nativo.
 *
 * Apagar não pede confirmação: apaga logo e oferece "Anular" no aviso —
 * mais rápido no caso normal e igualmente seguro no engano.
 */

export type ExpenseEditavel = {
  id: string;
  amount: number;
  date: Date;
  note: string | null;
  categoryId: string;
};

const EditorContext = createContext<(despesa: ExpenseEditavel) => void>(() => {});

export function useExpenseEditor() {
  return useContext(EditorContext);
}

function valorParaInput(valor: number) {
  return valor.toFixed(2).replace(".", ",");
}

export function ExpenseEditorProvider({ categories, children }: { categories: Category[]; children: ReactNode }) {
  const [despesa, setDespesa] = useState<ExpenseEditavel | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (despesa && dialog && !dialog.open) dialog.showModal();
  }, [despesa]);

  const fechar = useCallback(() => dialogRef.current?.close(), []);

  return (
    <EditorContext.Provider value={setDespesa}>
      {children}
      <dialog
        ref={dialogRef}
        onClose={() => setDespesa(null)}
        // tocar no fundo escurecido fecha (o próprio <dialog> é o fundo; o conteúdo é o filho)
        onClick={(event) => {
          if (event.target === event.currentTarget) fechar();
        }}
        aria-labelledby="titulo-editar-despesa"
        className="animate-folha m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] sm:m-auto sm:max-w-md sm:rounded-3xl"
      >
        {despesa && (
          <FormularioDespesa key={despesa.id} despesa={despesa} categories={categories} onFechar={fechar} />
        )}
      </dialog>
    </EditorContext.Provider>
  );
}

function FormularioDespesa({
  despesa,
  categories,
  onFechar,
}: {
  despesa: ExpenseEditavel;
  categories: Category[];
  onFechar: () => void;
}) {
  const [categoryId, setCategoryId] = useState(despesa.categoryId);
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, iniciarGuardar] = useTransition();
  const [aApagar, iniciarApagar] = useTransition();
  const avisar = useToast();
  const ocupado = aGuardar || aApagar;

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setErro(null);
    iniciarGuardar(async () => {
      const resultado = await updateExpense(despesa.id, formData);
      if (resultado.status === "success") {
        onFechar();
        avisar({ message: `Alterações guardadas · ${resultado.message}` });
      } else {
        setErro(resultado.message ?? "Não foi possível guardar.");
      }
    });
  }

  function apagar() {
    setErro(null);
    iniciarApagar(async () => {
      const resultado = await deleteExpense(despesa.id);
      if (!resultado.ok) {
        setErro("Não foi possível apagar.");
        return;
      }
      onFechar();
      const apagada = resultado.deleted;
      avisar({
        message: `Despesa de ${formatCurrency(despesa.amount)} apagada`,
        action: apagada
          ? {
              label: "Anular",
              onClick: async () => {
                const reposta = await restoreExpense(apagada);
                avisar(
                  reposta.ok
                    ? { message: "Despesa reposta." }
                    : { message: reposta.message ?? "Não foi possível repor.", tone: "error" },
                );
              },
            }
          : undefined,
      });
    });
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {/* "pega" da folha — só decorativa, ajuda a reconhecer o padrão no telemóvel */}
      <span aria-hidden className="mx-auto -mt-2 mb-1 h-1 w-10 rounded-full bg-border sm:hidden" />

      <div className="flex items-center justify-between">
        <h2 id="titulo-editar-despesa" className="text-base font-semibold">
          Editar despesa
        </h2>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar"
          className="rounded-full p-1.5 text-foreground-muted transition-colors hover:bg-surface-muted"
        >
          <X size={18} />
        </button>
      </div>

      <input type="hidden" name="categoryId" value={categoryId} />

      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-foreground-muted">Categoria</legend>
        {/* fila deslizante: todas as categorias à mão sem ocupar o ecrã todo */}
        <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {categories.map((category) => {
            const ativa = category.id === categoryId;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={ativa}
                onClick={() => setCategoryId(category.id)}
                className={clsx(
                  "flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition-all active:scale-95",
                  ativa ? "border-accent bg-accent/10 text-foreground" : "border-border text-foreground-muted",
                )}
              >
                <CategoryIcon icon={category.icon} color={category.color} size={11} />
                {category.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Valor (€)
          <input
            required
            type="text"
            inputMode="decimal"
            autoComplete="off"
            name="amount"
            defaultValue={valorParaInput(despesa.amount)}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground tabular-nums outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Data
          <input
            required
            type="date"
            name="date"
            max={toDateInputValue()}
            defaultValue={toDateInputValue(despesa.date)}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-accent"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
        Nota (opcional)
        <input
          type="text"
          name="note"
          maxLength={200}
          defaultValue={despesa.note ?? ""}
          placeholder="ex: compras da semana"
          className="rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </label>

      {erro && (
        <p role="alert" className="text-sm text-danger">
          {erro}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={apagar}
          disabled={ocupado}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-4 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
        >
          <Trash2 size={16} aria-hidden />
          {aApagar ? "A apagar…" : "Apagar"}
        </button>
        <button
          type="submit"
          disabled={ocupado}
          className="flex-1 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-opacity disabled:opacity-60"
        >
          {aGuardar ? "A guardar…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
