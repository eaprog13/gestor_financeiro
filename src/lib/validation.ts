import { z } from "zod";
import { ICON_MAP } from "@/lib/icons";
import { THEME_OPTIONS } from "@/lib/theme";
import { COLOR_SCHEME_OPTIONS } from "@/lib/colorScheme";

/** "12,50" (teclado português) vale o mesmo que "12.50"; espaços ("1 200") ignorados. */
function normalizarDecimal(valor: unknown) {
  return typeof valor === "string" ? valor.replace(/\s/g, "").replace(",", ".") : valor;
}

const valorEmEuros = z.preprocess(
  normalizarDecimal,
  z.coerce
    .number({ error: "Indica um valor válido." })
    .refine(Number.isFinite, { error: "Indica um valor válido." })
    .positive("O valor tem de ser maior que zero.")
    .max(1_000_000, "Valor demasiado alto.")
    // a coluna é numeric(12, 2): cêntimos, nunca frações de cêntimo
    .transform((v) => Math.round(v * 100) / 100),
);

/** Primeiro ano aceite numa despesa — antes disto é quase de certeza um erro de digitação. */
export const ANO_MINIMO_DESPESA = 2000;

/**
 * "yyyy-MM-dd" de um dia que existe mesmo (31 de fevereiro não), entre 2000
 * e amanhã. Antes aceitava qualquer texto: uma data mal formada rebentava a
 * action e um ano trocado (2062) criava uma barra nova no gráfico anual e
 * entrava na "média anual". "Amanhã" e não "hoje": o servidor corre em UTC
 * e, à meia-noite em Portugal, o "hoje" do browser já pode ser o dia seguinte.
 */
export const dataDespesaSchema = z
  .string({ error: "Indica uma data." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Indica uma data válida.")
  .refine(
    (texto) => {
      const [ano, mes, dia] = texto.split("-").map(Number) as [number, number, number];
      const data = new Date(Date.UTC(ano, mes - 1, dia));
      return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
    },
    { error: "Esta data não existe." },
  )
  .refine((texto) => Number(texto.slice(0, 4)) >= ANO_MINIMO_DESPESA, { error: "Data demasiado antiga." })
  .refine(
    (texto) => {
      const amanha = new Date();
      amanha.setUTCDate(amanha.getUTCDate() + 1);
      return texto <= amanha.toISOString().slice(0, 10);
    },
    { error: "A data não pode ser no futuro." },
  );

export const expenseSchema = z.object({
  categoryId: z.uuid({ error: "Escolhe uma categoria." }),
  amount: valorEmEuros,
  date: dataDespesaSchema,
  note: z
    .string()
    .max(200, "Máximo de 200 caracteres.")
    .nullish()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined)),
});

/** Uma despesa acabada de apagar, devolvida pelo browser para o "Anular". */
export const restoreExpenseSchema = expenseSchema.extend({
  id: z.uuid(),
  createdBy: z.uuid().nullish(),
  recurringId: z.uuid().nullish(),
});

/** Despesa fixa mensal (renda, luz...) — formulário em /categorias. */
export const recurringSchema = z.object({
  categoryId: z.uuid({ error: "Escolhe uma categoria." }),
  amount: valorEmEuros,
  note: expenseSchema.shape.note,
  dayOfMonth: z.coerce
    .number({ error: "Indica o dia do mês." })
    .int("Indica o dia do mês.")
    // 1–28: existe em todos os meses (fevereiro incluído)
    .min(1, "O dia tem de ser entre 1 e 28.")
    .max(28, "O dia tem de ser entre 1 e 28."),
});

/** Valor só deste mês ao registar uma fixa (conta da luz mais cara) — vazio = o valor habitual. */
export const valorOpcionalSchema = z.preprocess(
  (v) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v),
  valorEmEuros.optional(),
);

/** Query string de /historico — vem do URL, por isso tudo é opcional e tolerante. */
export const historyFiltersSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional().catch(undefined),
  categoryId: z.uuid().optional().catch(undefined),
  /** Só as despesas registadas por este membro. */
  member: z.uuid().optional().catch(undefined),
  search: z.string().trim().max(100).optional().catch(undefined),
});

// z.email() e não z.string().email() (obsoleto no zod 4); o trim e o
// "Indica o email." vêm antes, para um campo vazio dar a mensagem certa.
const emailSchema = z.string().trim().min(1, "Indica o email.").pipe(z.email({ error: "Email inválido." }));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Indica a password."),
});

// Política de password igual à do gestor_investimento (era só min(8), sem
// exigir variedade de caracteres): esta app guarda as finanças da família.
export const passwordSchema = z
  .string()
  .min(10, "A password tem de ter pelo menos 10 caracteres.")
  .max(128)
  .regex(/[A-Z]/, "Deve incluir pelo menos uma letra maiúscula.")
  .regex(/[a-z]/, "Deve incluir pelo menos uma letra minúscula.")
  .regex(/[0-9]/, "Deve incluir pelo menos um número.");

/** Ids que vêm do browser (Server Actions): só UUIDs chegam à base de dados. */
export const idSchema = z.uuid({ error: "Identificador inválido." });

// Só o nome: as contas criam-se no painel do Supabase, não na app.
export const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Nome demasiado curto.").max(80),
});

export const themeSchema = z.object({
  theme: z.enum(THEME_OPTIONS.map((t) => t.id) as [string, ...string[]], { error: "Tema inválido." }),
});

export const colorSchemeSchema = z.object({
  colorScheme: z.enum(COLOR_SCHEME_OPTIONS.map((o) => o.id) as [string, ...string[]], {
    error: "Aparência inválida.",
  }),
});

/** "year" ou "yyyy-MM" — ver CategoryViewPicker/getDashboardData. */
export const categoryViewSchema = z.object({
  view: z
    .string()
    .refine((v) => v === "year" || /^\d{4}-\d{2}$/.test(v), { error: "Vista inválida." }),
});

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "As passwords não coincidem.",
    path: ["confirmPassword"],
  });

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nome demasiado curto.")
    .max(40, "Nome demasiado longo."),
  icon: z
    .string()
    .refine((v) => v in ICON_MAP, { error: "Ícone inválido." }),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  // campo opcional do formulário: vazio = sem orçamento
  budget: z.preprocess(
    (v) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? null : v),
    valorEmEuros.nullable(),
  ),
});
