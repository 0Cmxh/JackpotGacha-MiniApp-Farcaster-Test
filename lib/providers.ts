'use client'
import { ethers } from 'ethers'

// Multiple RPC endpoints for Base network
const BASE_RPC_URLS = [
  'https://mainnet.base.org',
  'https://base.llamarpc.com',
  'https://base.blockpi.network/v1/rpc/public',
  'https://1rpc.io/base',
  'https://base-rpc.publicnode.com'
]

let cachedProvider: ethers.JsonRpcProvider | null = null

export async function getReadOnlyProvider(): Promise<ethers.JsonRpcProvider> {
  if (cachedProvider) {
    console.log('🔄 Using cached read-only provider')
    return cachedProvider
  }

  console.log('🌐 Creating new read-only provider with fallback RPCs...')

  // Try each RPC until one works
  for (let i = 0; i < BASE_RPC_URLS.length; i++) {
    const rpcUrl = BASE_RPC_URLS[i]
    console.log(`📡 Testing RPC ${i + 1}/${BASE_RPC_URLS.length}: ${rpcUrl}`)

    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl)

      // Test the connection with a simple call
      await Promise.race([
        provider.getBlockNumber(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('RPC timeout')), 3000)
        )
      ])

      console.log(`✅ RPC ${i + 1} working: ${rpcUrl}`)
      cachedProvider = provider
      return provider
    } catch (error) {
      console.log(`❌ RPC ${i + 1} failed: ${rpcUrl}`, error)
      continue
    }
  }

  // If all RPCs fail, use the first one anyway
  console.log('⚠️ All RPCs failed, using default as last resort')
  const fallbackProvider = new ethers.JsonRpcProvider(BASE_RPC_URLS[0])
  cachedProvider = fallbackProvider
  return fallbackProvider
}

// Clear cache if needed
export function clearProviderCache() {
  cachedProvider = null
}