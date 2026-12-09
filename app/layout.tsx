import type { Metadata } from "next";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./globals.css";
import Header from "./Header";
import AiAsistent from "./components/AiAsistent";

export const metadata: Metadata = {
  title: "StudentHub",
  description: "Stanovi, poslovi, skripte i cimeri za studente.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="hr">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Header />
        {children}
        <AiAsistent />
      </body>
    </html>
  );
}