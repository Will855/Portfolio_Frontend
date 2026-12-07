/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  // Permite abrir el dev server desde la IP de la LAN (p.ej. 192.168.0.60:3010
  // desde el movil). Next.js 16 bloquea por defecto los recursos de dev
  // cross-origin y la pagina se queda en "Cargando..." sin esto.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '192.168.0.60'],
};

export default nextConfig;
