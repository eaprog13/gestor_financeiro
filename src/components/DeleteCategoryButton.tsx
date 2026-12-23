"use client";

import { deleteCategory } from "@/app/actions";
import { ConfirmDeleteButton } from "@/components/ConfirmDeleteButton";
import { useToast } from "@/components/feedback/Toaster";

export function DeleteCategoryButton({ id, name }: { id: string; name: string }) {
  const avisar = useToast();

  return (
    <ConfirmDeleteButton
      label={`Apagar categoria: ${name}`}
      onConfirm={async () => {
        const result = await deleteCategory(id);
        avisar(
          result.ok
            ? { message: `Categoria "${name}" apagada.` }
            : { message: result.message ?? "Não foi possível apagar a categoria.", tone: "error" },
        );
      }}
    />
  );
}
