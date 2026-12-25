import React from "react";
import { getWebsiteSettings } from "@/lib/settings";
import { ContactView } from "@/components/contact/ContactView";

export const metadata = {
  title: "Contact Us",
};

export default async function ContactPage() {
  const settings = await getWebsiteSettings();
  return <ContactView settings={settings} />;
}
