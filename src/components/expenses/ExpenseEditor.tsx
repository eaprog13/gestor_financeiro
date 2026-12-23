"use client";

import { createContext, useCallback, useContext, useState, useTransition, type SubmitEvent, type ReactNode } from "react";
import { Trash2, X } from "lucide-react";
import { deleteExpense, restoreExpense, updateExpense } from "@/app/actions";
import { CategoryPicker } from "@/components/CategoryPicker";
import { useToast } from "@/components/feedback/Toaster";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { formatCurrency, toDateInputValue } from "@/lib/format";
import type { Category } from "@/core/types";

/**
 * Editar (e apagar) uma despesa: tocar numa linha de qualquer lista abre
 * esta folha, que sobe do fundo e se fecha a arrastá-la para baixo (Drawer,
 * vaul). Uma só folha por página (no layout), em vez de um formulário
 * escondido em cada linha: as listas continuam leves.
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
  const [aberta, setAberta] = useState(false);

  const abrir = useCallback((nova: ExpenseEditavel) => {
    setDespesa(nova);
    setAberta(true);
  }, []);
  // fecha a folha mas mantém a despesa montada: a folha desce com o conteúdo, não vazia
  const fechar = useCallback(() => setAberta(false), []);

  return (
    <EditorContext.Provider value={abrir}>
      {children}
      <Drawer open={aberta} onOpenChange={setAberta}>
        <DrawerContent>
          {despesa && (
            <FormularioDespesa key={despesa.id} despesa={despesa} categories={categories} onFechar={fechar} />
          )}
        </DrawerContent>
      </Drawer>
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
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, iniciarGuardar] = useTransition();
  const [aApagar, iniciarApagar] = useTransition();
  const avisar = useToast();
  const ocupado = aGuardar || aApagar;

  function guardar(event: SubmitEvent<HTMLFormElement>) {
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
    <form onSubmit={guardar} className="flex flex-col gap-4 px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <DrawerTitle>Editar despesa</DrawerTitle>
        <DrawerDescription className="sr-only">Muda o valor, a categoria, a data ou a nota, ou apaga a despesa.</DrawerDescription>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar" className="rounded-full">
          <X size={18} />
        </Button>
      </div>

      <CategoryPicker categories={categories} name="categoryId" defaultValue={despesa.categoryId} />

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
        <Button variant="danger" size="lg" onClick={apagar} disabled={ocupado}>
          <Trash2 size={16} aria-hidden />
          {aApagar ? "A apagar…" : "Apagar"}
        </Button>
        <Button type="submit" size="lg" disabled={ocupado} className="flex-1">
          {aGuardar ? "A guardar…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
