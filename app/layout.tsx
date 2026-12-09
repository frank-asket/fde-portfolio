import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Franck Asket — Forward Deployed Engineer",
  description:
    "Applied AI systems, enterprise integrations, and production-minded engineering by Franck Asket.",
  openGraph: {
    title: "Franck Asket — Forward Deployed Engineer",
    description: "Turning complex AI ideas into useful, reliable products.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
