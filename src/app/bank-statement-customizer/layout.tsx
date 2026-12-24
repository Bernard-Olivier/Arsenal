import type { ReactNode } from "react";

/** Shared page shell for the Bank Statement Customizer tool: title, description, and layout chrome. */
export default function BankStatementCustomizerLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-col flex-1 items-center px-4 py-16">
      <div className="w-full max-w-4xl">
        <h1 className="text-3xl font-semibold">Bank Statement Customizer</h1>
        <p className="mt-2 text-foreground/70">
          View the transactions in a Capitec CSV statement.
        </p>
        {children}
      </div>
    </main>
  );
}
