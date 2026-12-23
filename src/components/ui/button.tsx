"use client";

import type { ComponentProps } from "react";
import { Pressable } from "@/components/ui/pressable";
import { buttonVariants, type ButtonVariantProps } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

/**
 * Botão da app (padrão shadcn/ui), sobre o Pressable — mola e onda ao toque
 * em todos os botões, sem cada um ter de se lembrar disso. Os estilos vivem
 * em ./button-variants.ts (usáveis também no servidor).
 */
export function Button({
  className,
  variant,
  size,
  ...props
}: ComponentProps<typeof Pressable> & ButtonVariantProps) {
  return <Pressable className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
