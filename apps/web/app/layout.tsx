import { BusyIndicator } from "@/components/BusyIndicator";
import type { Metadata, Viewport } from "next";
import { Manrope, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { ThemeProvider } from "@nimasu/ui";
import { cookies } from "next/headers";
import { ServiceWorkerRegistration } from "../components/ServiceWorkerRegistration";
import { getTenantContext } from "@/lib/tenant";

// Manrope is the Quickito brand typeface. We keep the CSS variable name
// (--font-inter) that the shared Tailwind preset binds `font-sans` to.
const brandFont = Manrope({ subsets: ["latin"], variable: "--font-inter" });
const monoFont = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-ibm-mono" });

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenantContext().catch(() => null);
  const companyTitle = tenant?.name ? `Quickito | ${tenant.name}` : "Quickito";
  return {
    title: {
      template: `%s | ${companyTitle}`,
      default: companyTitle,
    },
    description: "Multi-tenant manufacturing ERP",
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: companyTitle,
    },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#08775b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const theme = (cookieStore.get("theme")?.value ?? "light") as "light" | "dark";

  return (
    <html lang="en" suppressHydrationWarning className={theme === "dark" ? "dark" : ""}>
      <body className={`${brandFont.variable} ${monoFont.variable} font-sans antialiased`}>
        <ThemeProvider defaultTheme={theme}>
          {children}
<BusyIndicator />
          <Toaster richColors position="top-right" />
        </ThemeProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}

