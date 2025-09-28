'use client'
import React from 'react'
import { getFarcasterSDK } from '../lib/farcaster-client'

export default function ShareButton({ url }: { url: string }) {
  async function share() {
    try {
      console.log('📤 Sharing cast...')
      const sdk = await getFarcasterSDK()
      await sdk.actions.composeCast({
        text: "Trying my luck on JackpotGacha 🎰 – $0.10 tickets on Base. Join me!",
        embeds: [url]
      })
      console.log('✅ Cast shared successfully')
    } catch (e) {
      console.error('❌ composeCast failed', e)
      // Fallback: copy URL to clipboard
      try {
        await navigator.clipboard.writeText(url)
        console.log('📋 URL copied to clipboard as fallback')
      } catch (clipboardError) {
        console.error('Failed to copy to clipboard:', clipboardError)
      }
    }
  }
  return (
    <button
      onClick={share}
      className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors duration-200 flex items-center gap-2"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
      </svg>
      Share
    </button>
  )
}
