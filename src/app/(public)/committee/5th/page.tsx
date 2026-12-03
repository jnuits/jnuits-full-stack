import { redirect } from "next/navigation";
import { resolveCommitteeAliasSlug } from "@/lib/committee/public";

export const revalidate = 300;

export default async function CommitteeFifthAliasPage() {
  const slug = await resolveCommitteeAliasSlug("5th");
  redirect(slug ? `/committee/${slug}` : "/committee");
}
