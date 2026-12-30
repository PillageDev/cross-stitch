import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/playfair-display'
import './globals.css'

export const metadata: Metadata = {
  title: 'Stitch Lab — Image to Cross-Stitch',
  description: 'Turn an image into a simplified cross-stitch pattern with an interactive chart and a printable thread palette.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
