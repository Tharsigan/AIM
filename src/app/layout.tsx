import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ToastProvider } from "@/components/ui/toast";
import { getWebsiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: {
    default: "AIM | Achievers In Mathematics — Sri Lankan GCE A/L Physics & Chemistry",
    template: "%s | AIM — Achievers In Mathematics",
  },
  description:
    "Achievers In Mathematics (AIM) — Work only for your success, not to bring others down. Prepare smarter for your Sri Lankan GCE A/L Physics and Chemistry examinations.",
  keywords: [
    "Sri Lanka A/L Physics",
    "Sri Lanka A/L Chemistry",
    "GCE Advanced Level MCQ",
    "A/L Daily MCQ Challenge",
    "A/L Science PDF Library",
  ],
  icons: {
    icon: "/brand/aim-logo.png",
    apple: "/brand/aim-logo.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getWebsiteSettings();

  return (
    <html lang="en">
      <body className="flex flex-col min-h-screen bg-slate-50 font-sans antialiased text-navy-900">
        <ToastProvider>
          <Navbar whatsappUrl={settings.whatsapp_community_url} />
          <main className="flex-grow">{children}</main>
          <Footer settings={settings} />
        </ToastProvider>
      </body>
    </html>
  );
}
