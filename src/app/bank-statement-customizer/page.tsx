import type { Metadata } from "next";
import StatementView from "./_components/StatementView";

/** Page metadata for the Bank Statement Customizer tool. */
export const metadata: Metadata = {
  title: "Bank Statement Customizer | Arsenal",
  description: "View the transactions in a Capitec CSV statement.",
};

/** Bank Statement Customizer tool page: statement upload and its transactions. */
export default function BankStatementCustomizerPage() {
  return (
    <div className="mt-8">
      <StatementView />
    </div>
  );
}
