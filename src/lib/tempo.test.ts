import { describe, expect, it } from "vitest";
import { agora } from "@/lib/tempo";

describe("agora (hora de Portugal)", () => {
  it("à 00:30 de Lisboa no verão (23:30 UTC) já é o dia seguinte", () => {
    const resultado = agora(new Date("2026-07-15T23:30:00Z"));
    expect(resultado.getDate()).toBe(16);
    expect(resultado.getHours()).toBe(0);
    expect(resultado.getMinutes()).toBe(30);
  });

  it("no inverno Lisboa está em UTC+0", () => {
    const resultado = agora(new Date("2026-01-31T23:30:00Z"));
    expect(resultado.getDate()).toBe(31);
    expect(resultado.getHours()).toBe(23);
  });

  it("à meia-noite e meia de 1 de agosto, o mês já é agosto", () => {
    const resultado = agora(new Date("2026-07-31T23:30:00Z"));
    expect(resultado.getMonth()).toBe(7);
    expect(resultado.getDate()).toBe(1);
  });
});
