import './globals.css'
import React from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'JackpotGacha',
  description: 'JackpotGacha raffle on Base: $0.10 tickets, top-5 jackpot, random 85% refunds.',
  other: {
    'fc:miniapp': JSON.stringify({
      version: "1",
      imageUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://jackpotgacha.vercel.app'}/og-image.png`,
      button: {
        title: "JackpotGacha",
        action: {
          url: process.env.NEXT_PUBLIC_APP_URL || 'https://jackpotgacha.vercel.app'
        }
      }
    })
  }
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
