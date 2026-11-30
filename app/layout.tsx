import type { Metadata } from "next";
import { SurvivalProvider } from "@/components/SurvivalProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "FUCK THIS JOB™ — Corporate Survival Division",
  description:
    "A gloriously unprofessional corner of the internet for corporate survivors. Fight your virtual boss, vent, and smash your imaginary office.",
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <SurvivalProvider>{children}</SurvivalProvider>
      </body>
    </html>
  );
}
