import Link from "next/link";
import { auth, signOut } from "@/auth";
import { SECTIONS } from "@/lib/sections";

export default async function Home() {
  const session = await auth();
  const name = session?.user?.name?.split(" ")[0] ?? "there";

  return (
    <main>
      <h1>Hi {name}</h1>
      <p className="muted">What do you want to manage?</p>
      <div className="grid">
        {SECTIONS.map((s) => (
          <Link key={s.slug} href={`/${s.slug}`} className="card">
            <span className="icon" aria-hidden>{s.icon}</span>
            <h2>{s.title}</h2>
            <p>{s.description}</p>
          </Link>
        ))}
      </div>
      <form
        style={{ marginTop: 32 }}
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button className="link" type="submit">Sign out</button>
      </form>
    </main>
  );
}
