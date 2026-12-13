import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/safe-redirect";

type CheckEmailPageProps = {
  searchParams: Promise<{ type?: string; email?: string; next?: string }>;
};

export default async function CheckEmailPage({
  searchParams,
}: CheckEmailPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.type === "vendor" || params.type === "customer")
    query.set("type", params.type);
  if (params.email) query.set("email", params.email);
  const next = safeNextPath(params.next, "");
  if (next) query.set("next", next);
  redirect(`/verify-email?${query.toString()}`);
}
