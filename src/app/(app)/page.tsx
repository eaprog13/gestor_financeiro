import { subMonths } from "date-fns";
import { getCurrentProfile, getDashboardData } from "@/lib/data";
import { formatMonthLabel, toMonthInputValue } from "@/lib/format";
import { QuickAddPanel } from "@/components/QuickAddPanel";
import { SummaryCards } from "@/components/SummaryCards";
import { RecurringCard, type RecurringItem } from "@/components/RecurringCard";
import { BudgetCard } from "@/components/BudgetCard";
import { CategoryBreakdown } from "@/components/CategoryBreakdown";
import { RecentExpenses } from "@/components/RecentExpenses";

// Reads today's/this month's totals straight from the database on every
// request — always show what was just added, never a stale build-time copy.
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const requestedView = typeof params.view === "string" ? params.view : undefined;

  // Sem "?view" na URL, cai para a preferência guardada em profiles.category_view
  // (ver CategoryViewPicker/updateCategoryView) — "year" por defeito para quem
  // ainda não escolheu nada. O perfil já foi lido pelo layout (cache).
  const perfil = await getCurrentProfile();
  const view = requestedView ?? perfil?.categoryView ?? "year";

  const {
    now,
    categories,
    monthTotal,
    todayTotal,
    monthCount,
    breakdown,
    breakdownTotal,
    breakdownLabel,
    view: resolvedView,
    recentExpenses,
    recurring,
    budget,
  } = await getDashboardData(view);

  const monthLabel = formatMonthLabel(now);
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const date = subMonths(now, i);
    return { value: toMonthInputValue(date), label: formatMonthLabel(date) };
  });

  // Só o que o cartão precisa de mostrar — não passa a despesa inteira ao browser.
  const recurringItems: RecurringItem[] = recurring.map(({ recurring: fixa, category, registered, late }) => ({
    id: fixa.id,
    name: fixa.note ?? category.name,
    icon: category.icon,
    color: category.color,
    amount: fixa.amount,
    dayOfMonth: fixa.dayOfMonth,
    registered: registered ? { expenseId: registered.id, amount: registered.amount } : null,
    late,
  }));

  return (
    <div className="flex flex-col gap-5">
      <SummaryCards monthLabel={monthLabel} monthTotal={monthTotal} todayTotal={todayTotal} monthCount={monthCount} />
      <div className="animate-entrada" style={{ animationDelay: "180ms" }}>
        <QuickAddPanel categories={categories} />
      </div>
      {recurringItems.length > 0 && (
        <div className="animate-entrada" style={{ animationDelay: "220ms" }}>
          <RecurringCard items={recurringItems} monthLabel={monthLabel} />
        </div>
      )}
      <div className="animate-entrada" style={{ animationDelay: "260ms" }}>
        <BudgetCard budget={budget} monthLabel={monthLabel} />
      </div>
      <div className="animate-entrada" style={{ animationDelay: "300ms" }}>
        <CategoryBreakdown
          breakdown={breakdown}
          total={breakdownTotal}
          label={breakdownLabel}
          view={resolvedView}
          monthOptions={monthOptions}
        />
      </div>
      <div className="animate-entrada" style={{ animationDelay: "340ms" }}>
        <RecentExpenses expenses={recentExpenses} />
      </div>
    </div>
  );
}
