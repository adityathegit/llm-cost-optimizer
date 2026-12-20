import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TokenTrim by Meterline — Deterministic LLM Cost Optimizer",
  description:
    "Analyze your multi-model LLM API workloads across 7 providers, model deterministic savings without double-counting, and generate shareable optimization reports.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  openGraph: {
    title: "TokenTrim by Meterline — Deterministic LLM Cost Optimizer",
    description:
      "Calculate exact LLM API savings across model downgrades, prompt caching, batch pricing, smart routing, and committed capacity.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim by Meterline",
    description: "Deterministic LLM API workload cost analyzer & optimization engine.",
  },
};

export const viewport: Viewport = {
  themeColor: "#fafafa",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#FAFAFA] text-[#09090B] antialiased selection:bg-[#09090B] selection:text-white">
        {children}
      </body>
    </html>
  );
}
