import { EulaWrapper } from "@/components/EulaWrapper";
import PostHogProvider from "@/components/PostHogProvider";
import Providers from "@/components/Providers";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { enUS, esES, frFR } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Enlaye AI Risk Assistant",
  description: "Web application for Enlaye AI Risk Assistant",
};

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const clerkLocalization =
    locale === "es" ? esES : locale === "fr" ? frFR : enUS;

  return (
    <html
      lang={locale}
      className={cn(geistSans.variable, geistMono.variable)}
      suppressHydrationWarning
    >
      <head>
        <meta name="theme-color" content="#004D7F" />
      </head>
      <body>
        <ClerkProvider localization={clerkLocalization}>
          <PostHogProvider>
            <Providers>
              <NextIntlClientProvider locale={locale} messages={messages}>
                <EulaWrapper>{children}</EulaWrapper>
              </NextIntlClientProvider>
            </Providers>
            <Toaster position="top-center" richColors />
          </PostHogProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
