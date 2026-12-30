import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sistema de Manutenções · Jumper Elétrica",
  description:
    "Controle das manutenções Rede A e Rede B: rotas, visitas, pendências e vencimentos.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#10151b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Tema antes da primeira pintura (sem flash): lê a
            preferência salva ou o ?theme= do host e resolve
            claro/escuro/sistema — espelha lib/theme.ts. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var m=new URLSearchParams(location.search).get('theme');" +
              "if(m!=='claro'&&m!=='escuro'&&m!=='sistema')m=localStorage.getItem('jp-theme');" +
              "if(m!=='claro'&&m!=='escuro'&&m!=='sistema')m='sistema';" +
              "var d=m==='escuro'||(m==='sistema'&&matchMedia('(prefers-color-scheme: dark)').matches);" +
              "document.documentElement.dataset.themeMode=m;" +
              "document.documentElement.dataset.theme=d?'dark':'light';" +
              "}catch(e){document.documentElement.dataset.theme='light';}})();",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
