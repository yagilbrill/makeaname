import type { Metadata, Viewport } from "next";
import { Assistant, Karantina } from "next/font/google";
import { getI18n } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const assistant = Assistant({ subsets: ["hebrew", "latin"], variable: "--font-assistant", display: "swap" });
const karantina = Karantina({ subsets: ["hebrew", "latin"], weight: "700", variable: "--font-karantina", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: publicEnv.appName, template: `%s · ${publicEnv.appName}` },
    description: t("meta.description"),
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#6d1231",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir, dict } = await getI18n();
  return (
    <html lang={locale} dir={dir} className={`${assistant.variable} ${karantina.variable}`}>
      <body className="antialiased">
        <I18nProvider locale={locale} dict={dict}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
