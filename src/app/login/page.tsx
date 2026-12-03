import { signIn } from "@/auth";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main style={{ textAlign: "center", paddingTop: 96 }}>
      <h1>🏠 Home</h1>
      <p className="muted">Sign in to continue</p>
      {error && <p role="alert">This account is not allowed.</p>}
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
