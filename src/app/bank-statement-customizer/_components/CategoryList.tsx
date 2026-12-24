import { useRef, useState } from "react";
import { compareWithBudget } from "@/src/app/bank-statement-customizer/_lib/budgets";
import {
  getCategoryName,
  getCategoryTotals,
} from "@/src/app/bank-statement-customizer/_lib/categories";
import { formatCents } from "@/src/app/bank-statement-customizer/_lib/format";
import type {
  Budget,
  CategoryTotal,
  Transaction,
} from "@/src/app/bank-statement-customizer/_lib/types";
import { BudgetEditor } from "./BudgetEditor";

/** Props for `CategoryList`. */
type CategoryListProps = {
  /** Transactions to add up per category. */
  transactions: Transaction[];
  /** Categories to list even when they have no transactions. */
  categories: string[];
  /** Category the transaction list is filtered to, or null for all. */
  selectedCategory: string | null;
  /** Called with the category to filter to, or null to show all. */
  onSelect: (category: string | null) => void;
  /** Categories left out of the totals. */
  excludedCategories: string[];
  /** Called with the category to exclude, or to include again. */
  onToggleExcluded: (category: string) => void;
  /** All budgets. */
  budgets: Budget[];
  /** Called with a new or changed budget. */
  onSetBudget: (budget: Budget) => void;
  /** Called with the category whose budget to remove. */
  onRemoveBudget: (category: string) => void;
};

/** Class names shared by the buttons that change a category. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card py-1 font-medium transition-colors hover:border-foreground/30";

/**
 * Collapsible list of categories with their totals and budgets. Clicking a name
 * filters the transaction list.
 */
export function CategoryList({
  transactions,
  categories,
  selectedCategory,
  onSelect,
  excludedCategories,
  onToggleExcluded,
  budgets,
  onSetBudget,
  onRemoveBudget,
}: CategoryListProps) {
  /** Category whose budget is being edited, or null when none is. */
  const [editingCategory, setEditingCategory] = useState<string | null>(null);

  return (
    <details open className="mt-8">
      <summary className="cursor-pointer">
        <h2 className="inline text-lg font-medium">Categories</h2>
      </summary>
      <ul className="mt-2 text-sm">
        {getCategoryTotals(transactions, categories).map(total => {
          const { category } = total;
          return (
            <CategoryRow
              key={category}
              total={total}
              isSelected={category === selectedCategory}
              onSelect={() => onSelect(category === selectedCategory ? null : category)}
              isExcluded={excludedCategories.includes(category)}
              onToggleExcluded={() => onToggleExcluded(category)}
              budget={budgets.find(budget => budget.category === category)?.amount ?? null}
              onSetBudget={amount => onSetBudget({ category, amount })}
              onRemoveBudget={() => onRemoveBudget(category)}
              isEditing={category === editingCategory}
              onEditingChange={isEditing => setEditingCategory(isEditing ? category : null)}
            />
          );
        })}
      </ul>
    </details>
  );
}

/** Props for `BudgetSummary`. */
type BudgetSummaryProps = {
  /** Total of the category in cents, signed as in the file. */
  net: number;
  /** Budget in cents. */
  budget: number;
};

/** A category's budget with what was spent and what remains. */
function BudgetSummary({ net, budget }: BudgetSummaryProps) {
  const { spent, remaining } = compareWithBudget(net, budget);

  return (
    <ul className="flex flex-wrap gap-x-4 tabular-nums">
      <li>Budget {formatCents(budget)}</li>
      <li>Spent {formatCents(spent)}</li>
      {remaining < 0 ? (
        <li className="font-medium text-red-600 dark:text-red-400">
          Over by {formatCents(-remaining)}
        </li>
      ) : (
        <li>Remaining {formatCents(remaining)}</li>
      )}
    </ul>
  );
}

/** Props for `CategoryRow`. */
type CategoryRowProps = {
  /** The category with its total. */
  total: CategoryTotal;
  /** True when the transaction list is filtered to the category. */
  isSelected: boolean;
  /** Called to filter to the category, or to show all again. */
  onSelect: () => void;
  /** True when the category is left out of the totals. */
  isExcluded: boolean;
  /** Called to exclude the category, or include it again. */
  onToggleExcluded: () => void;
  /** Budget in cents, or null when there is none. */
  budget: number | null;
  /** Called with the new budget in cents. */
  onSetBudget: (amount: number) => void;
  /** Called to remove the budget. */
  onRemoveBudget: () => void;
  /** True when the budget is being edited. */
  isEditing: boolean;
  /** Called to open or close the budget editor. */
  onEditingChange: (isEditing: boolean) => void;
};

/** One category with its total, budget and buttons. */
function CategoryRow({
  total: { category, net, count },
  isSelected,
  onSelect,
  isExcluded,
  onToggleExcluded,
  budget,
  onSetBudget,
  onRemoveBudget,
  isEditing,
  onEditingChange,
}: CategoryRowProps) {
  /** Button that opens the budget editor, focused again when it closes. */
  const budgetButtonRef = useRef<HTMLButtonElement>(null);
  const name = getCategoryName(category);
  const budgetAction = budget === null ? "Set budget" : "Edit budget";
  const dimmed = isExcluded ? "opacity-60" : "";

  /** Closes the budget editor and returns focus to its button. */
  function closeEditor() {
    onEditingChange(false);
    budgetButtonRef.current?.focus();
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-card-border py-2">
      <div className={`min-w-0 flex-1 ${dimmed}`}>
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={onSelect}
          className="wrap-anywhere text-left underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground aria-pressed:font-semibold aria-pressed:decoration-foreground"
        >
          {name}
        </button>
        <p className="text-foreground/70">
          {count} {count === 1 ? "transaction" : "transactions"}
          {isExcluded && <span className="sr-only">, not in the totals</span>}
        </p>
        {budget !== null && <BudgetSummary net={net} budget={budget} />}
      </div>
      <p className={`whitespace-nowrap tabular-nums ${dimmed}`}>{formatCents(net)}</p>
      <div className="flex w-full gap-2 sm:w-auto">
        <button
          ref={budgetButtonRef}
          type="button"
          aria-label={`${budgetAction} for ${name}`}
          aria-expanded={isEditing}
          onClick={() => onEditingChange(!isEditing)}
          className={`w-28 ${BUTTON_CLASS}`}
        >
          {budgetAction}
        </button>
        <button
          type="button"
          aria-label={`${isExcluded ? "Include" : "Exclude"} ${name}`}
          onClick={onToggleExcluded}
          className={`w-20 ${BUTTON_CLASS}`}
        >
          {isExcluded ? "Include" : "Exclude"}
        </button>
      </div>
      {isEditing && (
        <BudgetEditor
          name={name}
          amount={budget}
          onSave={amount => {
            onSetBudget(amount);
            closeEditor();
          }}
          onRemove={() => {
            onRemoveBudget();
            closeEditor();
          }}
          onCancel={closeEditor}
        />
      )}
    </li>
  );
}
