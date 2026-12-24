import { getCategoryName } from "@/src/app/bank-statement-customizer/_lib/categories";

/** Props for `TransactionFilters`. */
type TransactionFiltersProps = {
  /** Text to search for. */
  search: string;
  /** Category the list is filtered to, or null for all. */
  category: string | null;
  /** Called with the new search text on every keystroke. */
  onSearchChange: (search: string) => void;
  /** Called to show all categories again. */
  onCategoryClear: () => void;
};

/** Search box for the transaction list, with the active category beside it. */
export function TransactionFilters({
  search,
  category,
  onSearchChange,
  onCategoryClear,
}: TransactionFiltersProps) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input
        type="search"
        value={search}
        onChange={event => onSearchChange(event.target.value)}
        placeholder="Search descriptions"
        aria-label="Search transactions by description"
        className="w-full rounded-lg border border-card-border bg-card px-4 py-2 outline-none focus:border-foreground/40 sm:max-w-xs"
      />
      {category !== null && (
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <p className="wrap-anywhere">
            <span className="text-foreground/70">Category:</span> {getCategoryName(category)}
          </p>
          <button
            type="button"
            onClick={onCategoryClear}
            className="whitespace-nowrap rounded-lg border border-card-border bg-card px-3 py-1 font-medium transition-colors hover:border-foreground/30"
          >
            Show all
          </button>
        </div>
      )}
    </div>
  );
}
