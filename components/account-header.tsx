import Link from "next/link";
import { LanguageWidget } from "@/components/language-widget";

export function AccountHeader() {
  return (
    <header className="account-page-header">
      <Link className="wordmark" href="/">yung <span>kai</span></Link>
      <LanguageWidget />
    </header>
  );
}
