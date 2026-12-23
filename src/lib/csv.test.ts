import { describe, expect, it } from "vitest";
import { celulaCsv, ficheiroCsv, valorCsv } from "@/lib/csv";

describe("celulaCsv", () => {
  it("deixa texto simples como está", () => {
    expect(celulaCsv("Supermercado")).toBe("Supermercado");
  });

  it("põe entre aspas o que tem ; aspas ou mudanças de linha", () => {
    expect(celulaCsv("pão; leite")).toBe('"pão; leite"');
    expect(celulaCsv('o "grande"')).toBe('"o ""grande"""');
    expect(celulaCsv("linha1\nlinha2")).toBe('"linha1\nlinha2"');
  });

  it("neutraliza fórmulas (CSV injection)", () => {
    expect(celulaCsv("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(celulaCsv("+351 912")).toBe("'+351 912");
    expect(celulaCsv("-5")).toBe("'-5");
    expect(celulaCsv("@SUM(A1)")).toBe("'@SUM(A1)");
  });
});

describe("ficheiroCsv", () => {
  it("UTF-8 com BOM, ';' e CRLF — o que o Excel pt-PT abre direto", () => {
    expect(ficheiroCsv([["Data", "Valor"], ["01/08/2026", valorCsv(12.5)]])).toBe("\uFEFFData;Valor\r\n01/08/2026;12,50\r\n");
  });
});
