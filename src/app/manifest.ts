import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MC Padel',
    short_name: 'MC Padel',
    description:
      'Organize Americano, Mexicano, KOTH, Club, Group Stage, and Knockout padel tournaments with MC Padel.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F2E7',
    theme_color: '#6B1D26',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
