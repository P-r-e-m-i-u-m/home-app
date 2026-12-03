import { auth, signOut } from "@/auth";
import { FloorPlan } from "./floor-plan";

export default async function Home() {
  const session = await auth();
  const name = session?.user?.name?.split(" ")[0];

  return (
    <main>
      <h1 className="greeting">{name ? `היי ${name}` : "היי"}</h1>
      <p className="lede">לאיזה חדר נכנסים?</p>
      <FloorPlan />
      <form
        style={{ marginTop: 28 }}
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button className="text-button" type="submit">התנתקות</button>
      </form>
    </main>
  );
}
