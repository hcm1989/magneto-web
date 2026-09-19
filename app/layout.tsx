import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Magneto — v0.12 hello",
  description: "QE CyberHome Next.js hello → FastAPI on Magneto",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
          background: "#0f1419",
          color: "#e7ecf1",
          minHeight: "100vh",
        }}
      >
        {children}
      </body>
    </html>
  );
}
