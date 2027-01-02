import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Modern Grounds — Crew Scoreboard",
  description:
    "Shop-floor TV dashboard for Modern Grounds LLC. Crew scoreboard, sales invoicing, and Q1 2027 scorecard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="Modern Grounds Crew Scoreboard" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
