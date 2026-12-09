import type { Metadata } from "next";
import "./globals.css";
import { DemoBanner } from "@/components/DemoBanner";
import { Header } from "@/components/Header";
import { cn } from "@/lib/utils";
import { Providers } from "@/providers/Providers";
import { halyardDisplay } from "./fonts";

export const metadata: Metadata = {
  title: "UMA Vote Notifier",
  description: "Get notified when you need to commit or reveal UMA votes",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      suppressHydrationWarning
      lang="en"
      className={cn("scroll-smooth", halyardDisplay.variable)}
    >
      <body className="min-h-dvh h-full items-center flex flex-col bg-background text-text w-screen">
        <Providers>
          <Header />
          <DemoBanner />
          {children}
        </Providers>
      </body>
    </html>
  );
}
