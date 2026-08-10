import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Calculadora de Inversión',
    short_name: 'Inversión',
    description: 'Calculadora de inversión a largo plazo con interés compuesto e inflación',
    start_url: '/es',
    scope: '/es',
    display: 'standalone',
    background_color: '#12171B',
    theme_color: '#D4AF37',
    lang: 'es-ES',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
