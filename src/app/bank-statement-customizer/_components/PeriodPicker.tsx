import { formatDate } from "@/src/app/bank-statement-customizer/_lib/format";
import type { OwnDates, Period } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `PeriodPicker`. */
type PeriodPickerProps = {
  /** All periods of the statement, oldest first. */
  periods: Period[];
  /** The selected one of `periods`. */
  period: Period;
  /** Dates chosen by the user, or null when the selected period is shown. */
  ownDates: OwnDates | null;
  /** Called with the start date of the period to show. */
  onSelect: (start: string) => void;
  /** Called with the user's new dates, or null to go back to the selected period. */
  onOwnDatesChange: (ownDates: OwnDates | null) => void;
};

/** Class names shared by the buttons. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors enabled:hover:border-foreground/30 disabled:opacity-50";

/** Chooses which dates to show: one of the statement's periods, or the user's own dates. */
export function PeriodPicker({
  periods,
  period,
  ownDates,
  onSelect,
  onOwnDatesChange,
}: PeriodPickerProps) {
  const index = periods.indexOf(period);
  const statementStart = periods[0].start;
  const statementEnd = periods[periods.length - 1].end;

  if (ownDates) {
    return (
      <div className="mt-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <DateInput
              label="Start date"
              value={ownDates.start}
              min={statementStart}
              max={statementEnd}
              onChange={start => onOwnDatesChange({ ...ownDates, start })}
            />
            <DateInput
              label="End date"
              value={ownDates.end}
              min={statementStart}
              max={statementEnd}
              onChange={end => onOwnDatesChange({ ...ownDates, end })}
            />
          </div>
          <button type="button" onClick={() => onOwnDatesChange(null)} className={BUTTON_CLASS}>
            {period.kind === "whole-statement"
              ? "Back to whole statement"
              : "Back to salary periods"}
          </button>
        </div>
        <p className="mt-1 text-sm text-foreground/70">
          The statement runs from {formatDate(statementStart)} to {formatDate(statementEnd)}.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="font-medium">
          {formatDate(period.start)} – {formatDate(period.end)}
          {period.kind === "before-salary" && " (incomplete)"}
        </p>
        <div className="flex flex-wrap gap-2">
          {periods.length > 1 && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onSelect(periods[index - 1].start)}
                className={BUTTON_CLASS}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={index === periods.length - 1}
                onClick={() => onSelect(periods[index + 1].start)}
                className={BUTTON_CLASS}
              >
                Next
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onOwnDatesChange({ start: period.start, end: statementEnd })}
            className={BUTTON_CLASS}
          >
            Choose dates
          </button>
        </div>
      </div>
      {period.kind === "before-salary" && (
        <p className="mt-1 text-sm text-foreground/70">
          The salary that started this period isn&apos;t in the statement.
        </p>
      )}
      {period.kind === "whole-statement" && (
        <p className="mt-1 text-sm text-foreground/70">
          No salary was found, so the whole statement is shown as one period.
        </p>
      )}
    </div>
  );
}

/** Props for `DateInput`. */
type DateInputProps = {
  /** Name of the date. */
  label: string;
  /** Current date, blank when incomplete. */
  value: string;
  /** First date offered. */
  min: string;
  /** Last date offered. */
  max: string;
  /** Called with the new date, blank when incomplete. */
  onChange: (date: string) => void;
};

/** One labelled date input. */
function DateInput({ label, value, min, max, onChange }: DateInputProps) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-foreground/70">{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={event => onChange(event.target.value)}
        className="rounded-lg border border-card-border bg-card px-3 py-2 text-base outline-none focus:border-foreground/40 dark:scheme-dark"
      />
    </label>
  );
}
