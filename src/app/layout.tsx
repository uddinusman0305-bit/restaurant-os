import type { ReactNode } from "react";
import "./globals.css";
export const metadata = { title: "Restaurant OS", description: "AI-powered restaurant management" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}` }} /></head>
      <body>{children}</body>
    </html>
  );
}
