import { revalidatePath, revalidateTag } from "next/cache";

export function revalidatePublicCommitteeProjection() {
  revalidateTag("public-committee", "max");
  revalidatePath("/about");
  revalidatePath("/committee");
  revalidatePath("/committee/[termSlug]", "page");
  revalidatePath("/members");
  revalidatePath("/members/[jnuitsId]", "page");
}
