import { describe, expect, it } from "vitest";
import { criarDependenciasFalsas } from "@/core/services/testFakes";
import {
  atualizarDespesaFixa,
  criarDespesaFixa,
  dataDoRegisto,
  registarDespesaFixa,
  registoDoMes,
} from "@/core/services/recurringService";
import type { RecurringExpense } from "@/core/types";

async function comRenda() {
  const deps = criarDependenciasFalsas();
  const casa = await deps.categorias.criar({ name: "Casa", icon: "Home", color: "#7c3aed", order: 0 });
  const criada = await criarDespesaFixa(deps, { categoryId: casa.id, amount: 650, note: "Renda", dayOfMonth: 8 });
  if (!criada.ok) throw new Error("não criou");
  return { deps, casa, renda: criada.recurring };
}

const MEMBRO = "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e";

describe("criar/atualizar despesa fixa", () => {
  it("recusa uma categoria inexistente", async () => {
    const deps = criarDependenciasFalsas();
    const resultado = await criarDespesaFixa(deps, { categoryId: "não-existe", amount: 10, dayOfMonth: 1 });
    expect(resultado).toEqual({ ok: false, message: "Categoria não encontrada." });
  });

  it("atualiza o valor e o dia", async () => {
    const { deps, casa, renda } = await comRenda();
    const resultado = await atualizarDespesaFixa(deps, renda.id, { categoryId: casa.id, amount: 700, dayOfMonth: 5 });
    expect(resultado.ok && resultado.recurring).toMatchObject({ amount: 700, dayOfMonth: 5 });
  });
});

describe("dataDoRegisto", () => {
  const fixa = { dayOfMonth: 8 } as RecurringExpense;

  it("usa o dia habitual se já passou", () => {
    expect(dataDoRegisto(fixa, new Date(2026, 7, 20, 9)).getDate()).toBe(8);
  });

  it("usa hoje se ainda não chegou o dia (paga mais cedo) — nunca uma data futura", () => {
    expect(dataDoRegisto(fixa, new Date(2026, 7, 3, 9)).getDate()).toBe(3);
  });

  it("guarda ao meio-dia, como as outras despesas", () => {
    expect(dataDoRegisto(fixa, new Date(2026, 7, 20, 9)).getHours()).toBe(12);
  });
});

describe("registarDespesaFixa", () => {
  it("cria a despesa ligada à fixa, com o autor e o valor habitual", async () => {
    const { deps, renda } = await comRenda();
    const resultado = await registarDespesaFixa(deps, renda.id, { agora: new Date(2026, 7, 20, 9), createdBy: MEMBRO });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.expense).toMatchObject({ amount: 650, note: "Renda", recurringId: renda.id, createdBy: MEMBRO });
    expect(resultado.categoryName).toBe("Casa");
  });

  it("aceita um valor diferente só este mês, sem mudar a fixa", async () => {
    const { deps, renda } = await comRenda();
    const resultado = await registarDespesaFixa(deps, renda.id, {
      agora: new Date(2026, 7, 20, 9),
      createdBy: MEMBRO,
      amount: 690,
    });
    expect(resultado.ok && resultado.expense.amount).toBe(690);
    expect((await deps.despesasFixas.obterPorId(renda.id))?.amount).toBe(650);
  });

  it("não regista duas vezes no mesmo mês, mas regista no mês seguinte", async () => {
    const { deps, renda } = await comRenda();
    await registarDespesaFixa(deps, renda.id, { agora: new Date(2026, 7, 20, 9), createdBy: MEMBRO });

    const outraVez = await registarDespesaFixa(deps, renda.id, { agora: new Date(2026, 7, 25, 9), createdBy: MEMBRO });
    expect(outraVez).toEqual({ ok: false, message: "Já está registada este mês." });

    const setembro = await registarDespesaFixa(deps, renda.id, { agora: new Date(2026, 8, 9, 9), createdBy: MEMBRO });
    expect(setembro.ok).toBe(true);
  });

  it("registoDoMes só encontra a deste mês", async () => {
    const { deps, renda } = await comRenda();
    await registarDespesaFixa(deps, renda.id, { agora: new Date(2026, 6, 20, 9), createdBy: MEMBRO });
    const despesas = await deps.despesas.listar();
    expect(registoDoMes(renda, despesas, new Date(2026, 6, 28))).not.toBeNull();
    expect(registoDoMes(renda, despesas, new Date(2026, 7, 2))).toBeNull();
  });
});
