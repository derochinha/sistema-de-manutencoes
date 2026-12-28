import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pg é um pacote de servidor; mantê-lo externo ao bundle evita problemas
  // com dependências nativas/opcionais dele no build da Vercel.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
