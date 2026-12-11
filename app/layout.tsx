import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "الدولار اليوم | أسعار العملات والذهب والأخبار", description: "تابع أسعار صرف العملات والذهب والأخبار الاقتصادية والسياسية في سورية وتركيا ودول الخليج.", metadataBase: new URL("https://example.com") };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }
