import Link from "next/link";
import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { loadSections, shoppingText } from "@/lib/shopping";
import { CopyButton } from "../copy-button";
import { ShoppingList } from "./shopping-list";

export default async function ShoppingPage() {
  await connection();
  const sections = await loadSections(getDb());
  return (
    <main>
      <Link href="/inventory" className="back">→ מלאי</Link>
      <header className="room-header" data-paint="sage">
        <h1>רשימת קניות</h1>
      </header>
      {sections.length === 0 ? (
        <div className="empty">
          <strong>אין מה לקנות</strong>
          הכול במלאי.
        </div>
      ) : (
        <>
          <ShoppingList sections={sections} />
          <CopyButton text={shoppingText(sections)} />
        </>
      )}
    </main>
  );
}
