import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";

export default async function RootPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/auth/login");
  redirect(ctx.role === "coach" ? "/coach/dashboard" : "/player/dashboard");
}
