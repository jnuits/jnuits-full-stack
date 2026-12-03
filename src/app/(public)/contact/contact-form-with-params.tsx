"use client";

import { useSearchParams } from "next/navigation";
import { ContactFormCard } from "./contact-form-card";

type InquiryCategory = {
  label: string;
  value: string;
};

export function ContactFormWithParams({
  inquiryCategories,
}: {
  inquiryCategories: InquiryCategory[];
}) {
  const searchParams = useSearchParams();
  const message = searchParams.get("message");
  const error = searchParams.get("error");
  const categoryParam = searchParams.get("category");
  const defaultCategory =
    categoryParam && inquiryCategories.some((category) => category.value === categoryParam)
      ? categoryParam
      : "general";
  const defaultSubject = searchParams.get("subject") ?? "";

  return (
    <ContactFormCard
      key={`${defaultCategory}:${defaultSubject}:${message ?? ""}:${error ?? ""}`}
      defaultCategory={defaultCategory}
      defaultSubject={defaultSubject}
      error={error}
      inquiryCategories={inquiryCategories}
      message={message}
    />
  );
}
