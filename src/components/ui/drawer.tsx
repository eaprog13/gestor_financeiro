"use client";

import type { ComponentProps } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { ID_RAIZ_APP } from "@/components/ui/raiz-app";
import { cn } from "@/lib/utils";

/**
 * Folha que sobe do fundo e se fecha a arrastá-la para baixo, com mola —
 * como as folhas nativas do iOS/Android (vaul, a mesma do shadcn/ui; por
 * baixo é um Dialog do Radix: foco preso lá dentro, Esc fecha, leitores de
 * ecrã anunciam o título). No computador fica centrada e mais estreita.
 */
export const Drawer = DrawerPrimitive.Root;

export function DrawerContent({ className, children, ...props }: ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    // Desenhada DENTRO do contentor da app e não no <body>: fora dele perdia
    // a cor de destaque e o modo claro/escuro escolhidos em Preferências.
    <DrawerPrimitive.Portal container={typeof document === "undefined" ? undefined : document.getElementById(ID_RAIZ_APP)}>
      <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
      <DrawerPrimitive.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-b-0 border-border bg-surface text-foreground shadow-2xl outline-none",
          className,
        )}
        {...props}
      >
        {/* a "pega": mostra que se pode arrastar */}
        <div aria-hidden className="mx-auto mt-3 mb-1 h-1.5 w-11 shrink-0 rounded-full bg-border" />
        <div className="overflow-y-auto overscroll-contain">{children}</div>
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Portal>
  );
}

export function DrawerTitle({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Title>) {
  return <DrawerPrimitive.Title className={cn("text-base font-semibold", className)} {...props} />;
}

export function DrawerDescription({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Description>) {
  return <DrawerPrimitive.Description className={cn("text-xs text-foreground-muted", className)} {...props} />;
}
