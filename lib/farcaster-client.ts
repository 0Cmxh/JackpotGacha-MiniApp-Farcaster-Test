'use client'

// Dynamic import wrapper for Farcaster SDK to avoid SSR issues
let sdkPromise: Promise<any> | null = null

export async function getFarcasterSDK() {
  if (typeof window === 'undefined') {
    throw new Error('Farcaster SDK can only be used on the client side')
  }

  if (!sdkPromise) {
    sdkPromise = import('@farcaster/miniapp-sdk').then(module => module.sdk)
  }

  return sdkPromise
}