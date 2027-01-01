import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ToastProvider } from "@/components/ui/toast";
import { LanguageProvider } from "@/i18n/provider";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { getWebsiteSettings } from "@/lib/settings";

const inter = localFont({
  src: "../../public/fonts/Inter-Variable.ttf",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

const notoSansTamil = localFont({
  src: "../../public/fonts/NotoSansTamil-Variable.ttf",
  weight: "100 900",
  variable: "--font-noto-tamil",
  display: "swap",
  preload: false,
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansTamil.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var l=localStorage.getItem('aim_locale');if(!l){var m=document.cookie.match(/(?:^|; )aim_locale=([^;]+)/);l=m?m[1]:null;}if(l==='ta'||l==='en'){document.documentElement.lang=l;}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex flex-col min-h-screen bg-slate-50 dark:bg-[#0B0D12] font-sans antialiased text-navy-900 dark:text-[#F1F5F9]">
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <Navbar whatsappUrl={settings.whatsapp_community_url} />
              <main className="flex-grow">{children}</main>
              <Footer settings={settings} />
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
