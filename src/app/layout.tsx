import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/caveat-brush/400.css";
import "@fontsource/patrick-hand/400.css";
import "@/styles/global.css";

export const metadata: Metadata = {
  title: "shelf",
  description: "A scrapbook for everything you read, watch and play.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon-maskable-512.png" },
  appleWebApp: { capable: true, title: "shelf" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafcff" },
    { media: "(prefers-color-scheme: dark)", color: "#1c2138" },
  ],
};

/** Picks the saved paper before the first paint, so a dark diary never flashes white. The app takes over from there. */
const EARLY_PAPER = `try{var t=localStorage.getItem("shelf:theme")||JSON.parse(localStorage.getItem("shelf:v1")).library.settings.theme}catch(e){}
document.documentElement.dataset.paper=t==="light"||t==="dark"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: EARLY_PAPER }} />
        {children}
      </body>
    </html>
  );
}
