import { redirect } from "next/navigation";
import { serverAuth } from "./server";

export async function requireOrganizer() {
  const auth = await serverAuth();
  if (!auth) redirect("/login");

  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: organizer } = await auth.from("organizers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!organizer) redirect("/login?status=failed");

  return { auth, organizerId: organizer.id as string };
}
