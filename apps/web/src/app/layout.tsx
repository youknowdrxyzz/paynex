import type { Metadata } from "next";
import { AppTheme } from "@/components/AppTheme";

export const metadata: Metadata = {
  title: "PAYNEX — Merchant Dashboard",
  description: "A clear, developer-friendly payment sandbox.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body style={{ margin: 0 }}><AppTheme>{children}</AppTheme></body></html>;
}
