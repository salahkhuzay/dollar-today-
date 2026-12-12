import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "الدولار اليوم | أسعار العملات والتحليلات العالمية",
  description: "لوحة عربية وإنجليزية لمتابعة أسعار العملات والذهب والأسواق العالمية، مع أخبار اقتصادية وسياسية وتحليلات وقراءات خبراء مرتبطة بالمصادر الأصلية.",
  applicationName: "الدولار اليوم",
  keywords: ["الدولار اليوم", "سعر الدولار", "الليرة السورية", "أسعار العملات", "الذهب", "تحليلات الأسواق", "Dollar Today"],
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
