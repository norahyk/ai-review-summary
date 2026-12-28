import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '買い時チェッカー',
    short_name: '買い時',
    description: '日用品の価格を過去の相場と比較して買い時を判断するアプリ',
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F6F2',
    theme_color: '#F7F6F2',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
