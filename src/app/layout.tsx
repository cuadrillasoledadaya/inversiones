import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Calculadora de Inversión",
  description: "Calculadora de inversión a largo plazo con interés compuesto e inflación",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
