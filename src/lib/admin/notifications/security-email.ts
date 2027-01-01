import { buildAdminAdvisoryEmail } from "@/lib/notifications/email-builders";

const base = "https://jnuits.org.bd";
const preferences = base + "/admin/settings/profile";
export function buildAdminSecurityEmail(input: {title: string; summary: string; actorLabel: string; occurredAt: string}) {
  const date = new Date(input.occurredAt);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid notice time");
  const title = input.title.replace(/[\r\n]/g, " ").slice(0, 160);
  const paragraphs = [input.summary.slice(0,512), "Actor: " + input.actorLabel.slice(0,200), "Recorded change (UTC): " + date.toISOString()];
  const links = [{label:"View your security notices",href:base+"/admin/notifications"}];
  return { subject: "JnUITS: " + title, html: buildAdminAdvisoryEmail({title,paragraphs,links}),
    text: [title,...paragraphs,links[0].href,"Manage optional email preferences: " + preferences].join("\n\n") };
}
