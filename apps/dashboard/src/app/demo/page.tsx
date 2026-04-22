import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function DemoLegacyRedirect() {
  const session = await auth();
  redirect(session?.user?.id ? "/command-center" : "/login?redirect=/command-center");
}
