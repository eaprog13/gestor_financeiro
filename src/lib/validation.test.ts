import { describe, expect, it } from "vitest";
import {
  categorySchema,
  categoryViewSchema,
  colorSchemeSchema,
  expenseSchema,
  historyFiltersSchema,
  idSchema,
  loginSchema,
  passwordSchema,
  updateUserSchema,
} from "@/lib/validation";

const CATEGORIA = "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e";

function dataRelativa(dias: number) {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

describe("expenseSchema", () => {
  it("aceita uma despesa válida", () => {
    const result = expenseSchema.safeParse({
      categoryId: "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e",
      amount: "12.50",
      date: "2026-08-15",
      note: "  Pão e leite  ",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.note).toBe("Pão e leite");
  });

  it("rejeita valor zero ou negativo", () => {
    expect(expenseSchema.safeParse({ categoryId: "c", amount: "0", date: "2026-08-15" }).success).toBe(false);
    expect(expenseSchema.safeParse({ categoryId: "c", amount: "-5", date: "2026-08-15" }).success).toBe(false);
  });

  it("rejeita valor acima do limite", () => {
    const result = expenseSchema.safeParse({ categoryId: "c", amount: "1000001", date: "2026-08-15" });
    expect(result.success).toBe(false);
  });

  it("rejeita sem categoria ou sem data", () => {
    expect(expenseSchema.safeParse({ categoryId: "", amount: "10", date: "2026-08-15" }).success).toBe(false);
    expect(expenseSchema.safeParse({ categoryId: "c", amount: "10", date: "" }).success).toBe(false);
  });

  it("aceita vírgula decimal e arredonda aos cêntimos", () => {
    const result = expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "12,499", date: "2026-08-15" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.amount).toBe(12.5);
    const comEspacos = expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "1 200,50", date: "2026-08-15" });
    if (comEspacos.success) expect(comEspacos.data.amount).toBe(1200.5);
    expect(comEspacos.success).toBe(true);
  });

  it("rejeita texto que não é número", () => {
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "doze", date: "2026-08-15" }).success).toBe(false);
  });

  it("rejeita datas mal formadas ou que não existem (antes rebentava a action)", () => {
    for (const date of ["ontem", "15/08/2026", "2026-02-31", "2026-13-01"]) {
      expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date }).success, date).toBe(false);
    }
  });

  it("rejeita anos absurdos e datas no futuro (o erro de digitação 2062)", () => {
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date: "1999-12-31" }).success).toBe(false);
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date: "2062-01-01" }).success).toBe(false);
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date: dataRelativa(3) }).success).toBe(false);
  });

  it("aceita hoje e amanhã (folga do fuso horário do servidor)", () => {
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date: dataRelativa(0) }).success).toBe(true);
    expect(expenseSchema.safeParse({ categoryId: CATEGORIA, amount: "10", date: dataRelativa(1) }).success).toBe(true);
  });
});

describe("historyFiltersSchema", () => {
  it("ignora um categoryId que não é UUID em vez de o mandar à base de dados", () => {
    const filtros = historyFiltersSchema.parse({ month: "2026-08", categoryId: "abc", search: "prenda" });
    expect(filtros).toEqual({ month: "2026-08", categoryId: undefined, search: "prenda" });
  });

  it("ignora um mês mal formado e pesquisas enormes", () => {
    const filtros = historyFiltersSchema.parse({ month: "agosto", search: "x".repeat(500) });
    expect(filtros.month).toBeUndefined();
    expect(filtros.search).toBeUndefined();
  });
});

describe("categorySchema — orçamento", () => {
  it("vazio = sem orçamento", () => {
    const result = categorySchema.safeParse({ name: "Lazer", icon: "Film", color: "#123abc", budget: "" });
    expect(result.success && result.data.budget).toBe(null);
  });

  it("aceita '300,50' e recusa zero ou negativo", () => {
    const result = categorySchema.safeParse({ name: "Lazer", icon: "Film", color: "#123abc", budget: "300,50" });
    expect(result.success && result.data.budget).toBe(300.5);
    expect(categorySchema.safeParse({ name: "Lazer", icon: "Film", color: "#123abc", budget: "0" }).success).toBe(false);
  });
});

describe("categorySchema", () => {
  it("aceita uma categoria válida", () => {
    const result = categorySchema.safeParse({ name: "Streaming", icon: "Film", color: "#123abc" });
    expect(result.success).toBe(true);
  });

  it("rejeita ícone desconhecido", () => {
    const result = categorySchema.safeParse({ name: "X", icon: "IconeQueNaoExiste", color: "#123abc" });
    expect(result.success).toBe(false);
  });

  it("rejeita cor fora do formato hex", () => {
    expect(categorySchema.safeParse({ name: "X", icon: "Film", color: "azul" }).success).toBe(false);
    expect(categorySchema.safeParse({ name: "X", icon: "Film", color: "#fff" }).success).toBe(false);
  });

  it("rejeita nome demasiado curto", () => {
    expect(categorySchema.safeParse({ name: "A", icon: "Film", color: "#123abc" }).success).toBe(false);
  });
});

describe("passwordSchema (política de passwords da mudança de password)", () => {
  it("rejeita password curta", () => {
    expect(passwordSchema.safeParse("Curta1A").success).toBe(false);
  });

  it("rejeita password comprida mas sem variedade de caracteres", () => {
    expect(passwordSchema.safeParse("1234567890").success).toBe(false);
    expect(passwordSchema.safeParse("minusculas").success).toBe(false);
    expect(passwordSchema.safeParse("MAIUSCULAS").success).toBe(false);
  });

  it("aceita uma password válida", () => {
    expect(passwordSchema.safeParse("Password123").success).toBe(true);
  });
});

describe("updateUserSchema", () => {
  it("aceita um nome com 2 a 80 caracteres e tira os espaços das pontas", () => {
    const result = updateUserSchema.safeParse({ name: "  Ana  " });
    expect(result.success && result.data.name).toBe("Ana");
    expect(updateUserSchema.safeParse({ name: "A" }).success).toBe(false);
  });
});

describe("idSchema", () => {
  it("só aceita UUIDs", () => {
    expect(idSchema.safeParse("0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e").success).toBe(true);
    expect(idSchema.safeParse("1 or 1=1").success).toBe(false);
    expect(idSchema.safeParse("").success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("rejeita email inválido", () => {
    expect(loginSchema.safeParse({ email: "não-é-email", password: "x" }).success).toBe(false);
  });
});

describe("colorSchemeSchema", () => {
  it("aceita system/light/dark", () => {
    expect(colorSchemeSchema.safeParse({ colorScheme: "system" }).success).toBe(true);
    expect(colorSchemeSchema.safeParse({ colorScheme: "light" }).success).toBe(true);
    expect(colorSchemeSchema.safeParse({ colorScheme: "dark" }).success).toBe(true);
  });

  it("rejeita qualquer outro valor", () => {
    expect(colorSchemeSchema.safeParse({ colorScheme: "azul" }).success).toBe(false);
  });
});

describe("categoryViewSchema", () => {
  it("aceita 'year' e um mês no formato yyyy-MM", () => {
    expect(categoryViewSchema.safeParse({ view: "year" }).success).toBe(true);
    expect(categoryViewSchema.safeParse({ view: "2026-08" }).success).toBe(true);
  });

  it("rejeita formatos inválidos", () => {
    expect(categoryViewSchema.safeParse({ view: "2026" }).success).toBe(false);
    expect(categoryViewSchema.safeParse({ view: "agosto" }).success).toBe(false);
    expect(categoryViewSchema.safeParse({ view: "" }).success).toBe(false);
  });
});

describe("loginSchema — email (z.email, zod 4)", () => {
  it("campo vazio diz 'Indica o email.' e o email válido chega sem espaços", () => {
    const vazio = loginSchema.safeParse({ email: "   ", password: "x" });
    expect(!vazio.success && vazio.error.issues[0]?.message).toBe("Indica o email.");
    const valido = loginSchema.safeParse({ email: "  ana@familia.pt ", password: "x" });
    expect(valido.success && valido.data.email).toBe("ana@familia.pt");
  });
});
