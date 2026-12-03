export type Health = { status: "ok"; version: string };

export function getHealth(env: Record<string, string | undefined> = process.env): Health {
  return { status: "ok", version: env.APP_VERSION ?? "dev" };
}
