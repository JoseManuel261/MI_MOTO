import type { Metadata } from "next";
import { Neuton } from "next/font/google";
import "./globals.css";

const neuton = Neuton({
  subsets: ["latin"],
  weight: ["200", "300", "400", "700", "800"],
});

export const metadata: Metadata = {
  title: "Mi Moto | Control personal",
  description: "Lleva el control privado del crédito y los gastos de tu motocicleta.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO">
      <body className={neuton.className}>{children}</body>
    </html>
  );
}
