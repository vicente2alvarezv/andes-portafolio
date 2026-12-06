import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, JetBrains_Mono, Manrope, Plus_Jakarta_Sans } from "next/font/google";
import { Footer } from "@/components/sitio/Footer";
import { Header } from "@/components/sitio/Header";
import { SCRIPT_ESTILO } from "@/config/estilos";
import { SITE } from "@/config/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});
// Tipografías de las direcciones en evaluación: al elegir una, se quitan las otras.
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], display: "swap" });
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: `${SITE.nombre} · Reparte tu plata con menos riesgo`,
    template: `%s · ${SITE.nombre}`,
  },
  description: SITE.descripcion,
  applicationName: SITE.nombre,
};

export const viewport: Viewport = { themeColor: "#0e1217" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-CL"
      suppressHydrationWarning
      className={[inter, mono, fraunces, jakarta, manrope].map((f) => f.variable).join(" ")}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_ESTILO }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface-2 focus:px-3 focus:py-2 focus:text-sm"
        >
          Saltar al contenido
        </a>
        <Header />
        <main id="contenido" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
