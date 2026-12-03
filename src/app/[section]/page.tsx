import Link from "next/link";
import { notFound } from "next/navigation";
import { findSection } from "@/lib/sections";

export default async function SectionPage({ params }: PageProps<"/[section]">) {
  const section = findSection((await params).section);
  if (!section) notFound();

  return (
    <main>
      <Link href="/" className="link">← Home</Link>
      <h1 style={{ marginTop: 16 }}>
        {section.icon} {section.title}
      </h1>
      <p className="muted">Coming soon.</p>
    </main>
  );
}
