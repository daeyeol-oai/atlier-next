import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ATLIER — Objects for quieter rooms",
    template: "%s — ATLIER",
  },
  description:
    "A multilingual furniture atelier for enduring objects, honest materials, and considered rooms.",
  applicationName: "ATLIER",
  metadataBase: new URL(process.env.APP_URL ?? "http://127.0.0.1:3000"),
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f3f0e9",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
