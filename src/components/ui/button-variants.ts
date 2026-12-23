import { cva, type VariantProps } from "class-variance-authority";

/**
 * Estilos do botão (padrão shadcn/ui: variantes com cva). Num ficheiro SEM
 * "use client", de propósito: as páginas de servidor também os usam para
 * dar ar de botão a links (ex.: "Exportar CSV" no histórico) — uma função
 * exportada de um ficheiro "use client" só pode ser chamada no browser, e
 * o servidor rebentava com "Attempted to call buttonVariants() from the
 * server". Cores sempre dos tokens da app (--accent, --danger...).
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap outline-none transition-[background-color,box-shadow,opacity,color] duration-200 focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground shadow-sm shadow-accent/20 hover:shadow-md hover:shadow-accent/30 hover:brightness-110",
        outline: "border border-border bg-surface text-foreground hover:border-accent/50 hover:bg-surface-hover",
        ghost: "text-foreground-muted hover:bg-surface-hover hover:text-foreground",
        danger: "border border-border bg-surface text-danger hover:border-danger/40 hover:bg-danger/10",
      },
      size: {
        sm: "px-3 py-1.5 text-xs",
        md: "px-4 py-2.5 text-sm",
        lg: "px-4 py-3 text-sm",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
