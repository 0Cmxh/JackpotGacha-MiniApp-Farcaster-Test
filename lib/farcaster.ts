'use client'
import { ethers } from 'ethers'
import { getFarcasterSDK } from './farcaster-client'

// Initialize SDK and call ready - only once
let sdkInitialized = false
let sdkInitializing = false

// Helper function to detect if we're in Farcaster context
function isFarcasterContext(): boolean {
  if (typeof window === 'undefined') return false

  // Check for Farcaster-specific indicators
  const isFarcasterFrame = window.parent !== window
  const hasUserAgent = navigator.userAgent.toLowerCase().includes('farcaster') ||
                       navigator.userAgent.toLowerCase().includes('warpcast')
  const hasReferrer = document.referrer.includes('farcaster') ||
                      document.referrer.includes('warpcast') ||
                      document.referrer.includes('miniapps.farcaster.xyz')
  const isIframe = window.frameElement !== null
  const isPreview = window.location.href.includes('preview')

  console.log('🔍 Farcaster context detection:', {
    isFarcasterFrame,
    hasUserAgent,
    hasReferrer,
    isIframe,
    isPreview,
    userAgent: navigator.userAgent,
    referrer: document.referrer,
    location: window.location.href
  })

  return isFarcasterFrame || hasUserAgent || hasReferrer || isIframe || isPreview
}

export async function initializeSDK() {
  console.log('🚀 initializeSDK called')

  // Only run on client side
  if (typeof window === 'undefined') {
    console.log('❌ Not in browser environment, skipping SDK init')
    return
  }

  // If already initialized, return immediately
  if (sdkInitialized) {
    console.log('✅ SDK already initialized')
    return
  }

  // If currently initializing, wait for it to complete
  if (sdkInitializing) {
    console.log('⏳ SDK is currently initializing, waiting...')
    while (sdkInitializing) {
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    console.log('✅ SDK initialization wait completed')
    return
  }

  sdkInitializing = true
  console.log('🔄 Starting SDK initialization...')

  // Check if we're actually in Farcaster context
  const inFarcasterContext = isFarcasterContext()
  console.log(`🎯 In Farcaster context: ${inFarcasterContext}`)

  if (!inFarcasterContext) {
    console.log('ℹ️ Not in Farcaster context, skipping SDK initialization')
    sdkInitialized = true // Mark as initialized to prevent retries
    sdkInitializing = false
    return
  }

  try {
    console.log('📦 Loading Farcaster SDK...')
    const sdk = await Promise.race([
      getFarcasterSDK(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('SDK load timeout')), 5000)
      )
    ]) as any

    console.log('✅ SDK loaded successfully')

    console.log('🎯 Calling sdk.actions.ready()...')

    // Call ready() with timeout
    await Promise.race([
      sdk.actions.ready(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('ready() timeout')), 3000)
      )
    ])

    sdkInitialized = true
    console.log('🎉 Farcaster SDK initialized and ready() called successfully')
  } catch (error: any) {
    console.error('❌ Error initializing Farcaster SDK:', error)
    console.error('Error details:', {
      message: error?.message,
      stack: error?.stack
    })

    // If timeout, still mark as initialized to prevent infinite retries
    if (error?.message?.includes('timeout')) {
      console.log('⚠️ SDK timeout - marking as initialized to prevent infinite loading')
      sdkInitialized = true
    }

    // Don't throw error to allow app to work outside Farcaster context
  } finally {
    sdkInitializing = false
    console.log('🏁 SDK initialization process completed')
  }
}

export async function getMiniAppSigner(): Promise<ethers.Signer> {
  console.log('🔐 getMiniAppSigner called')
  await initializeSDK()

  try {
    console.log('📦 Getting SDK instance...')
    const sdk = await getFarcasterSDK()

    console.log('🌐 Getting Ethereum provider from SDK...')
    const ethProvider = await sdk.wallet.getEthereumProvider()
    console.log('✅ Ethereum provider obtained from SDK')

    console.log('🔗 Creating ethers BrowserProvider...')
    const provider = new ethers.BrowserProvider(ethProvider as any)

    console.log('✍️ Getting signer...')
    const signer = await provider.getSigner()
    console.log('✅ Signer obtained successfully')

    return signer
  } catch (error: any) {
    console.error('❌ Error getting MiniApp signer:', error)
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    })

    // Check if we're in preview mode and provide helpful message
    if (typeof window !== 'undefined' && window.location.href.includes('preview')) {
      throw new Error('Farcaster Preview mode detected - wallet functions may be limited. Try in actual Farcaster client.')
    }

    throw new Error('Failed to get signer - make sure app is running in Farcaster context')
  }
}

export async function getMiniAppProvider(): Promise<ethers.BrowserProvider | ethers.JsonRpcProvider> {
  console.log('🌐 getMiniAppProvider called')
  await initializeSDK()

  try {
    console.log('📦 Getting SDK instance...')
    const sdk = await getFarcasterSDK()

    console.log('🔗 Getting Ethereum provider from SDK...')
    const ethProvider = await sdk.wallet.getEthereumProvider()
    console.log('✅ Ethereum provider obtained from SDK')

    console.log('🏗️ Creating ethers BrowserProvider...')
    const provider = new ethers.BrowserProvider(ethProvider as any)
    console.log('✅ BrowserProvider created successfully')

    return provider
  } catch (error: any) {
    console.error('❌ Error getting MiniApp provider:', error)
    console.log('🔄 Falling back to read-only provider...')

    // Import dynamically to avoid SSR issues
    const { getReadOnlyProvider } = await import('./providers')
    const readOnlyProvider = await getReadOnlyProvider()
    console.log('✅ Using read-only provider as fallback')

    return readOnlyProvider
  }
}
