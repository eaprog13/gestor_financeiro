import type {
  RepositorioCategoria,
  RepositorioDespesa,
  RepositorioDespesaFixa,
  RepositorioPerfil,
} from "@/core/ports/repositories";
import type { FornecedorGestaoIdentidade } from "@/core/ports/identity";

/** Forma do contentor de dependências — ver src/composition/container.ts. */
export type Dependencias = {
  categorias: RepositorioCategoria;
  despesas: RepositorioDespesa;
  despesasFixas: RepositorioDespesaFixa;
  perfis: RepositorioPerfil;
  identidade: FornecedorGestaoIdentidade;
};
