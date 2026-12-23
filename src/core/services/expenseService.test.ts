import { describe, expect, it } from "vitest";
import type { Profile } from "@/core/types";
import { criarDependenciasFalsas } from "@/core/services/testFakes";
import { atualizarDespesa, criarDespesa, removerDespesa, restaurarDespesa } from "@/core/services/expenseService";

describe("criarDespesa", () => {
  it("recusa categoria inexistente", async () => {
    const deps = criarDependenciasFalsas();
    const resultado = await criarDespesa(deps, { categoryId: "não-existe", amount: 10, date: new Date() });
    expect(resultado).toEqual({ ok: false, message: "Categoria não encontrada." });
  });

  it("cria a despesa e devolve o nome da categoria", async () => {
    const deps = criarDependenciasFalsas();
    const cat = await deps.categorias.criar({ name: "Supermercado", icon: "ShoppingCart", color: "#16a34a", order: 0 });

    const resultado = await criarDespesa(deps, { categoryId: cat.id, amount: 42.5, date: new Date() });
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.categoryName).toBe("Supermercado");
      expect(resultado.expense.amount).toBe(42.5);
    }
  });
});

describe("removerDespesa", () => {
  it("remove a despesa e devolve-a (para o 'Anular')", async () => {
    const deps = criarDependenciasFalsas();
    const cat = await deps.categorias.criar({ name: "Farmácia", icon: "Pill", color: "#dc2626", order: 0 });
    const expense = await deps.despesas.criar({ categoryId: cat.id, amount: 5, date: new Date() });

    const removida = await removerDespesa(deps, expense.id);
    expect(removida?.id).toBe(expense.id);
    expect(await deps.despesas.contarPorCategoria(cat.id)).toBe(0);
  });

  it("devolve null se a despesa já não existia", async () => {
    const deps = criarDependenciasFalsas();
    expect(await removerDespesa(deps, "não-existe")).toBeNull();
  });
});

describe("atualizarDespesa", () => {
  it("muda valor, categoria, data e nota", async () => {
    const deps = criarDependenciasFalsas();
    const a = await deps.categorias.criar({ name: "A", icon: "Home", color: "#000000", order: 0 });
    const b = await deps.categorias.criar({ name: "B", icon: "Home", color: "#000000", order: 1 });
    const expense = await deps.despesas.criar({ categoryId: a.id, amount: 5, date: new Date("2026-08-01T12:00:00") });

    const resultado = await atualizarDespesa(deps, expense.id, {
      categoryId: b.id,
      amount: 7.5,
      date: new Date("2026-08-02T12:00:00"),
      note: "corrigido",
    });
    expect(resultado).toMatchObject({ ok: true, categoryName: "B" });
    expect(await deps.despesas.obterPorId(expense.id)).toMatchObject({ categoryId: b.id, amount: 7.5, note: "corrigido" });
  });

  it("recusa despesa ou categoria inexistentes", async () => {
    const deps = criarDependenciasFalsas();
    const cat = await deps.categorias.criar({ name: "A", icon: "Home", color: "#000000", order: 0 });
    const expense = await deps.despesas.criar({ categoryId: cat.id, amount: 5, date: new Date() });

    expect((await atualizarDespesa(deps, "não-existe", { categoryId: cat.id, amount: 1, date: new Date() })).ok).toBe(false);
    expect((await atualizarDespesa(deps, expense.id, { categoryId: "não-existe", amount: 1, date: new Date() })).ok).toBe(false);
  });
});

describe("restaurarDespesa", () => {
  it("repõe a despesa apagada com o mesmo id, e anular duas vezes não duplica", async () => {
    const deps = criarDependenciasFalsas();
    const cat = await deps.categorias.criar({ name: "A", icon: "Home", color: "#000000", order: 0 });
    const expense = await deps.despesas.criar({ categoryId: cat.id, amount: 9, date: new Date("2026-08-01T12:00:00") });
    await removerDespesa(deps, expense.id);

    const dados = { categoryId: cat.id, amount: 9, date: new Date("2026-08-01T12:00:00") };
    expect(await restaurarDespesa(deps, expense.id, dados)).toEqual({ ok: true });
    expect(await restaurarDespesa(deps, expense.id, dados)).toEqual({ ok: true });
    expect((await deps.despesas.listar()).filter((e) => e.id === expense.id)).toHaveLength(1);
  });
});

describe("restaurarDespesa — autor", () => {
  it("mantém um autor que é membro e descarta um id inventado", async () => {
    const membro = { id: "membro-1", name: "Ana" } as Profile;
    const deps = criarDependenciasFalsas([membro]);
    const cat = await deps.categorias.criar({ name: "A", icon: "Home", color: "#000000", order: 0 });
    const data = new Date("2026-08-01T12:00:00");

    await restaurarDespesa(deps, "d1", { categoryId: cat.id, amount: 5, date: data, createdBy: "membro-1" });
    await restaurarDespesa(deps, "d2", { categoryId: cat.id, amount: 5, date: data, createdBy: "intruso" });

    expect((await deps.despesas.obterPorId("d1"))?.createdBy).toBe("membro-1");
    expect((await deps.despesas.obterPorId("d2"))?.createdBy).toBeNull();
  });
});
