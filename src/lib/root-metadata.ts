import type { Metadata } from "next";
import { brandProfile } from "@/lib/branding";

export const rootMetadata: Metadata = {
  metadataBase: new URL("https://jnuits.org.bd"),
  title: {
    default: `${brandProfile.fullName} (${brandProfile.shortName})`,
    template: `%s | ${brandProfile.shortName}`,
  },
  description:
    `${brandProfile.slogan}. ${brandProfile.fullName} is the non-profit university IT club of ${brandProfile.university}, based at ${brandProfile.address}.`,
};
