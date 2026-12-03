import { redirect } from "next/navigation";
import { resolveCommitteeAliasSlug } from "@/lib/committee/public";

export const revalidate = 300;

export default async function CommitteeAdvisoryAliasPage() {
  const slug = await resolveCommitteeAliasSlug("advisory");
  redirect(slug ? `/committee/${slug}` : "/committee");
}
