import { IBM_Plex_Mono, Inter, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: "500", variable: "--font-plex" });

/** Public-site look: reference colours and type, applied by overriding the theme variables. */
export const siteTheme = `qk-site ${inter.className} ${display.variable} ${mono.variable}`;
