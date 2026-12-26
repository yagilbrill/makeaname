import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import { getI18n } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: publicEnv.appName, template: `%s · ${publicEnv.appName}` },
    description: t("meta.description"),
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#0B1220",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir, dict } = await getI18n();
  return (
    <html lang={locale} dir={dir} className={heebo.variable}>
      <body className="antialiased">
        <I18nProvider locale={locale} dict={dict}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
