"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { QuickAddPanel } from "@/components/QuickAddPanel";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { Category } from "@/core/types";

/**
 * Registar uma despesa a partir de QUALQUER página: o "+" da barra de baixo
 * (Nav.tsx) abre o registo rápido numa folha. Fecha sozinha depois de
 * guardar — o aviso com "Anular" continua a aparecer.
 */
const AbrirRegistoContext = createContext<() => void>(() => {});

export function useAbrirRegisto() {
  return useContext(AbrirRegistoContext);
}

export function QuickAddDrawerProvider({ categories, children }: { categories: Category[]; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  // muda a cada abertura: o painel recomeça do zero (sem categoria escolhida),
  // mas continua montado enquanto a folha desce — não desce vazia
  const [abertura, setAbertura] = useState(0);
  const abrir = useCallback(() => {
    setAbertura((n) => n + 1);
    setAberta(true);
  }, []);

  return (
    <AbrirRegistoContext.Provider value={abrir}>
      {children}
      <Drawer open={aberta} onOpenChange={setAberta}>
        <DrawerContent>
          <div className="px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <DrawerTitle className="mb-0.5">Nova despesa</DrawerTitle>
            <DrawerDescription className="mb-4">Escolhe a categoria e indica o valor.</DrawerDescription>
            <QuickAddPanel key={abertura} categories={categories} embedded onSaved={() => setAberta(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    </AbrirRegistoContext.Provider>
  );
}
