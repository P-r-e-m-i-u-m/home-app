import { signIn } from "@/auth";
import { FloorPlan } from "../floor-plan";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main className="login">
      <FloorPlan painted={false} />
      <div>
        <h1>Home</h1>
        <p>Expenses, supplies, projects and the house itself. For the two of us.</p>
      </div>
      {error && (
        <p className="error" role="alert">
          This Google account isn&apos;t on the list. Sign in with one of our accounts.
        </p>
      )}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button className="button" type="submit">Sign in with Google</button>
      </form>
    </main>
  );
}
