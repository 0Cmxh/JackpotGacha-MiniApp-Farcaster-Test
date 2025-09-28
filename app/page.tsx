'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { ethers } from 'ethers'
import { getMiniAppSigner, getMiniAppProvider, initializeSDK } from '../lib/farcaster'
import { getContract } from '../lib/contract'
import Countdown from '../components/Countdown'
import ShareButton from '../components/ShareButton'

// Icons
const TicketIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
  </svg>
)

const TrophyIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
  </svg>
)

const UserIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
)

type Round = {
  id: bigint;
  startTs: bigint;
  endTs: bigint;
  pot: bigint;
  vrfRequested: boolean;
  finalized: boolean;
}

export default function Page() {
  const [loading, setLoading] = useState(true)
  const [round, setRound] = useState<Round | null>(null)
  const [ticketWei, setTicketWei] = useState<bigint | null>(null)
  const [n, setN] = useState<number>(1)
  const [claimable, setClaimable] = useState<bigint>(0n)
  const [txHash, setTxHash] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'tickets' | 'prizes' | 'profile'>('tickets')
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [feedback, setFeedback] = useState<{type: 'error' | 'success' | 'info', message: string} | null>(null)

  async function refresh() {
    console.log('🔄 Refresh function called')

    // Only run in browser
    if (typeof window === 'undefined') {
      console.log('❌ Not in browser environment')
      return;
    }

    // Check if we're in preview mode and use more aggressive fallback
    const isPreviewMode = window.location.href.includes('preview') ||
                          window.location.href.includes('localhost') ||
                          !window.parent || window.parent === window

    if (isPreviewMode) {
      console.log('🔍 Preview mode detected - using direct RPC approach')
      try {
        // Use read-only provider directly for preview mode
        const { getReadOnlyProvider } = await import('../lib/providers')
        const provider = await getReadOnlyProvider()

        console.log('📄 Getting contract instance with read-only provider...')
        const c = getContract(provider)

        console.log('🎯 Getting current round with shorter timeout...')
        const rid: bigint = await Promise.race([
          c.currentRound(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('CurrentRound timeout')), 8000)
          )
        ]) as bigint
        console.log(`📊 Current round ID: ${rid}`)

        console.log('📋 Getting round details and price...')
        const [r, price] = await Promise.all([
          Promise.race([
            c.rounds(rid),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('Rounds timeout')), 8000)
            )
          ]),
          Promise.race([
            c.currentTicketWei(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('TicketWei timeout')), 8000)
            )
          ])
        ])

        console.log('✅ Contract data loaded successfully in preview mode')

        setRound({
          id: r.id,
          startTs: r.startTs,
          endTs: r.endTs,
          pot: r.pot,
          vrfRequested: r.vrfRequested,
          finalized: r.finalized,
        })
        setTicketWei(price)
        setClaimable(0n) // No claimable in preview mode
        return

      } catch (previewError) {
        console.error('❌ Preview mode contract loading failed:', previewError)
        // Fall through to regular fallback
      }
    }

    try {
      console.log('🌐 Getting MiniApp provider...')
      const provider = await Promise.race([
        getMiniAppProvider(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Provider timeout')), 12000)
        )
      ]) as ethers.BrowserProvider | ethers.JsonRpcProvider
      console.log('✅ Provider obtained')

      console.log('📄 Getting contract instance...')
      const c = getContract(provider)

      console.log('🎯 Getting current round...')
      const rid: bigint = await Promise.race([
        c.currentRound(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('CurrentRound timeout')), 12000)
        )
      ]) as bigint
      console.log(`📊 Current round ID: ${rid}`)

      console.log('📋 Getting round details and price in parallel...')
      const [r, price] = await Promise.all([
        Promise.race([
          c.rounds(rid),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Rounds timeout')), 12000)
          )
        ]),
        Promise.race([
          c.currentTicketWei(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('TicketWei timeout')), 12000)
          )
        ])
      ])

      console.log('Round details:', {
        id: r.id.toString(),
        startTs: r.startTs.toString(),
        endTs: r.endTs.toString(),
        pot: r.pot.toString(),
        vrfRequested: r.vrfRequested,
        finalized: r.finalized
      })
      console.log(`🎫 Ticket price: ${ethers.formatEther(price)} ETH`)

      setRound({
        id: r.id,
        startTs: r.startTs,
        endTs: r.endTs,
        pot: r.pot,
        vrfRequested: r.vrfRequested,
        finalized: r.finalized,
      })
      setTicketWei(price)

      // Show claimable from previous round and current (if any)
      try {
        console.log('👤 Getting user data...')
        const signer = await Promise.race([
          getMiniAppSigner(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Signer timeout')), 3000)
          )
        ]) as ethers.Signer
        const addr = await signer.getAddress()
        console.log(`📍 User address: ${addr}`)

        const prev = rid > 0n ? await c.claimable(rid - 1n, addr) : 0n
        const cur = await c.claimable(rid, addr)
        const totalClaimable = prev + cur
        console.log(`💎 Claimable amount: ${ethers.formatEther(totalClaimable)} ETH`)
        setClaimable(totalClaimable)
      } catch (signerError) {
        console.log('⚠️ Could not get signer (likely not in Farcaster context):', signerError)
        setClaimable(0n)
      }

      console.log('✅ Refresh completed successfully')
    } catch (error: any) {
      console.error('❌ Error loading contract data:', error)
      console.log('🔄 Using fallback data...')

      // Determine if this is a timeout or other error
      const isTimeout = error?.message?.includes('timeout')
      const isContractError = error?.message?.includes('NEXT_PUBLIC_CONTRACT_ADDRESS')

      if (isContractError) {
        setFeedback({type: 'error', message: 'Contract configuration missing. Please check environment variables.'})
      } else if (isTimeout) {
        setFeedback({type: 'error', message: 'Network timeout. Using demo data.'})
      }

      // Fallback data when not in Farcaster context or contract not available
      setRound({
        id: 1n,
        startTs: BigInt(Math.floor(Date.now() / 1000)),
        endTs: BigInt(Math.floor(Date.now() / 1000) + 7200), // 2 hours
        pot: 0n,
        vrfRequested: false,
        finalized: false,
      })
      setTicketWei(ethers.parseEther('0.0003')) // Mock price
      setClaimable(0n)
    }
  }

  useEffect(() => {
    const initializeApp = async () => {
      console.log('🚀 App initialization started')

      try {
        // Initialize SDK first (this will call ready() internally)
        console.log('📡 Initializing SDK...')
        await Promise.race([
          initializeSDK(),
          new Promise(resolve => setTimeout(resolve, 8000)) // 8s timeout
        ])
        console.log('✅ SDK initialization completed (or timed out)')

        // Then refresh data with timeout
        console.log('🔄 Starting data refresh...')
        await Promise.race([
          refresh(),
          new Promise(resolve => setTimeout(resolve, 20000)) // 20s timeout for contract calls
        ])
        console.log('✅ Data refresh completed (or timed out)')
      } catch (error) {
        console.error('❌ Error during app initialization:', error)

        // Always try to refresh with fallback data as last resort
        try {
          console.log('🔄 Attempting fallback data refresh...')
          await refresh()
        } catch (refreshError) {
          console.error('❌ Fallback refresh also failed:', refreshError)
          // Force fallback data
          setRound({
            id: 1n,
            startTs: BigInt(Math.floor(Date.now() / 1000)),
            endTs: BigInt(Math.floor(Date.now() / 1000) + 7200),
            pot: 0n,
            vrfRequested: false,
            finalized: false,
          })
          setTicketWei(ethers.parseEther('0.0003'))
          setClaimable(0n)
        }
      } finally {
        console.log('🏁 App initialization process finished, stopping loading')
        setLoading(false)
      }
    }

    // Add a failsafe timeout to always stop loading
    const failsafeTimeout = setTimeout(() => {
      console.log('⚠️ Failsafe timeout triggered - forcing loading to stop')
      setLoading(false)
    }, 30000) // 30 seconds max (adjusted for slow networks)

    initializeApp().finally(() => {
      clearTimeout(failsafeTimeout)
    })
  }, [])

  async function buy() {
    console.log('🎫 Buy function called')
    console.log('📊 Current state:', {
      ticketWei: ticketWei?.toString(),
      n,
      roundId: round?.id?.toString()
    })

    try {
      console.log('🔐 Getting MiniApp signer...')
      const signer = await getMiniAppSigner()
      const userAddress = await signer.getAddress()
      console.log('✅ Signer obtained:', userAddress)

      console.log('📄 Getting contract instance...')
      const c = getContract(signer)

      // Verify contract is working by checking basic functions
      console.log('🔍 Verifying contract connectivity...')
      try {
        const contractAddress = await c.getAddress()
        const currentRoundTest = await c.currentRound()
        console.log('✅ Contract verification successful:', {
          address: contractAddress,
          currentRound: currentRoundTest.toString()
        })
      } catch (verifyError) {
        console.error('❌ Contract verification failed:', verifyError)
        setFeedback({type: 'error', message: 'Unable to connect to contract. Please check network connection and try again.'})
        return
      }

      // Get fresh ticket price from contract to avoid price discrepancies
      console.log('💰 Getting current ticket price from contract...')

      // First, let's check if the contract is properly configured
      try {
        console.log('🔍 Checking contract configuration...')
        const vrfSubId = await c.VRF_SUB_ID()
        const ticketUsdCents = await c.ticketUsdCents()

        console.log('📊 Contract configuration:', {
          vrfSubId: vrfSubId.toString(),
          ticketUsdCents: ticketUsdCents.toString()
        })

        if (vrfSubId === 0n) {
          setFeedback({type: 'error', message: 'Contract not configured: VRF subscription ID is not set. Please contact the administrator.'})
          return
        }

      } catch (configError) {
        console.error('❌ Error checking contract configuration:', configError)
        setFeedback({type: 'error', message: 'Unable to verify contract configuration. Please try again.'})
        return
      }

      let currentTicketPrice: bigint
      try {
        currentTicketPrice = await c.currentTicketWei()
        console.log(`🎫 Current ticket price: ${ethers.formatEther(currentTicketPrice)} ETH`)

        if (currentTicketPrice === 0n) {
          setFeedback({type: 'error', message: 'Ticket price is zero. There may be an issue with the price feed.'})
          return
        }

      } catch (priceError: any) {
        console.error('❌ Error getting ticket price:', priceError)

        if (priceError.message?.includes('bad price')) {
          setFeedback({type: 'error', message: 'Price feed error: Unable to get current ETH/USD price. Please try again later.'})
        } else {
          setFeedback({type: 'error', message: 'Unable to get ticket price. Please try again.'})
        }
        return
      }

      const value = currentTicketPrice * BigInt(n)
      console.log(`💰 Calculated transaction value: ${ethers.formatEther(value)} ETH`)
      console.log(`🎯 Contract address: ${await c.getAddress()}`)

      // Check current round status
      const currentRoundId = await c.currentRound()
      const roundInfo = await c.rounds(currentRoundId)
      const currentTime = Math.floor(Date.now() / 1000)

      console.log('📊 Round status:', {
        roundId: currentRoundId.toString(),
        endTime: roundInfo.endTs.toString(),
        currentTime,
        hasEnded: currentTime > Number(roundInfo.endTs),
        isFinalized: roundInfo.finalized
      })

      if (currentTime > Number(roundInfo.endTs)) {
        setFeedback({type: 'error', message: 'This round has ended. Please wait for the next round.'})
        return
      }

      if (roundInfo.finalized) {
        setFeedback({type: 'error', message: 'This round has been finalized. Please wait for the next round.'})
        return
      }

      // Check if user has enough balance
      const balance = await signer.provider?.getBalance(userAddress)
      console.log(`💳 User balance: ${balance ? ethers.formatEther(balance) : 'unknown'} ETH`)

      if (balance && balance < value) {
        const errorMsg = `Insufficient balance. You need ${ethers.formatEther(value)} ETH but only have ${ethers.formatEther(balance)} ETH`
        console.log('❌ Insufficient balance')
        setFeedback({type: 'error', message: errorMsg})
        return
      }

      console.log('📝 Calling buyTickets contract function...')
      console.log('Transaction details:', {
        to: await c.getAddress(),
        value: value.toString(),
        data: c.interface.encodeFunctionData('buyTickets', [n])
      })

      // Try to estimate gas first with proper error handling
      try {
        console.log('⛽ Estimating gas...')
        console.log('Gas estimation params:', {
          n,
          value: value.toString(),
          valueInEth: ethers.formatEther(value)
        })

        const gasEstimate = await c.buyTickets.estimateGas(n, { value })
        console.log('✅ Gas estimate:', gasEstimate.toString())
      } catch (gasError: any) {
        console.error('❌ Gas estimation failed:', gasError)
        console.error('Full error details:', {
          message: gasError.message,
          reason: gasError.reason,
          code: gasError.code,
          data: gasError.data,
          transaction: gasError.transaction
        })

        // More detailed error checking
        if (gasError.message?.includes('ended') || gasError.reason?.includes('ended')) {
          setFeedback({type: 'error', message: 'Round has ended. Cannot buy tickets.'})
        } else if (gasError.message?.includes('underpay') || gasError.reason?.includes('underpay')) {
          setFeedback({type: 'error', message: 'Insufficient ETH sent. Please refresh and try again.'})
        } else if (gasError.message?.includes('bad price') || gasError.reason?.includes('bad price')) {
          setFeedback({type: 'error', message: 'Price feed error. Please try again later.'})
        } else if (gasError.message?.includes('n=0')) {
          setFeedback({type: 'error', message: 'Invalid ticket quantity. Must be greater than 0.'})
        } else if (gasError.code === 'CALL_EXCEPTION' && !gasError.reason) {
          // This is likely the "missing revert data" error
          setFeedback({type: 'error', message: 'Contract execution failed. This could be due to: insufficient balance, network issues, or contract configuration problems. Please check your ETH balance and try again.'})
        } else {
          setFeedback({type: 'error', message: `Transaction simulation failed: ${gasError.reason || gasError.message || 'Unknown error'}`})
        }
        return
      }

      const tx = await c.buyTickets(n, { value })
      console.log('✅ Transaction sent:', tx.hash)

      console.log('⏳ Waiting for transaction confirmation...')
      const rec = await tx.wait()
      console.log('✅ Transaction confirmed:', rec.hash)

      setTxHash(rec.hash)
      await refresh()
      setFeedback({type: 'success', message: `Successfully bought ${n} ticket(s)! Transaction: ${rec.hash.slice(0, 10)}...`})
    } catch (error: any) {
      console.error('❌ Error buying tickets:', error)
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        data: error.data,
        stack: error.stack
      })

      if (error.message?.includes('Farcaster context')) {
        setFeedback({type: 'error', message: 'This feature only works within Farcaster. Please open this app through Warpcast or another Farcaster client.'})
      } else if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
        setFeedback({type: 'info', message: 'Transaction was cancelled by user.'})
      } else if (error.message?.includes('insufficient funds')) {
        setFeedback({type: 'error', message: 'Insufficient funds to complete the transaction.'})
      } else if (error.code === 'NETWORK_ERROR') {
        setFeedback({type: 'error', message: 'Network error. Please check your connection and try again.'})
      } else if (error.message?.includes('NEXT_PUBLIC_CONTRACT_ADDRESS')) {
        setFeedback({type: 'error', message: 'App configuration error. Please check environment variables.'})
      } else {
        setFeedback({type: 'error', message: `Error buying tickets: ${error.message || 'Unknown error'}`})
      }
    }
  }

  async function claim() {
    try {
      const provider = await getMiniAppProvider()
      const cRead = getContract(provider)
      const rid: bigint = await cRead.currentRound()
      const signer = await getMiniAppSigner()
      const c = getContract(signer)
      const userAddress = await signer.getAddress()

      // Try claim previous round first, then current
      if (rid > 0n) {
        const prev = await cRead.claimable(rid - 1n, userAddress)
        if (prev > 0n) {
          console.log(`Claiming ${ethers.formatEther(prev)} ETH from round ${rid - 1n}`)
          const tx = await c.claim(rid - 1n)
          await tx.wait()
          console.log('Claim successful')
          await refresh()
          return
        }
      }

      const cur = await cRead.claimable(rid, userAddress)
      if (cur > 0n) {
        console.log(`Claiming ${ethers.formatEther(cur)} ETH from round ${rid}`)
        const tx = await c.claim(rid)
        await tx.wait()
        console.log('Claim successful')
        await refresh()
        return
      }

      setFeedback({type: 'info', message: 'No rewards available to claim.'})
    } catch (error: any) {
      console.error('Error claiming rewards:', error)

      if (error.message?.includes('Farcaster context')) {
        setFeedback({type: 'error', message: 'This feature only works within Farcaster. Please open this app through Warpcast or another Farcaster client.'})
      } else if (error.message?.includes('user rejected')) {
        setFeedback({type: 'info', message: 'Transaction was cancelled.'})
      } else {
        setFeedback({type: 'error', message: 'Error claiming rewards. Please try again.'})
      }
    }
  }

  const potEth = useMemo(()=>{
    if (!round) return '0'
    return Number(ethers.formatEther(round.pot)).toFixed(6)
  }, [round])

  // Mock data for demonstration - simulating real Farcaster profiles
  const mockPrizes = [
    { 
      id: 1, 
      winner: '0x1234...5678', 
      farcasterName: 'alice.eth',
      displayName: 'Alice',
      pfpUrl: 'https://i.imgur.com/placeholder1.jpg',
      amount: '0.25 ETH', 
      position: 1, 
      round: 42 
    },
    { 
      id: 2, 
      winner: '0x9876...5432', 
      farcasterName: 'bob.crypto',
      displayName: 'Bob',
      pfpUrl: 'https://i.imgur.com/placeholder2.jpg',
      amount: '0.12 ETH', 
      position: 2, 
      round: 42 
    },
    { 
      id: 3, 
      winner: '0xabcd...efgh', 
      farcasterName: 'charlie.nft',
      displayName: 'Charlie',
      pfpUrl: 'https://i.imgur.com/placeholder3.jpg',
      amount: '0.06 ETH', 
      position: 3, 
      round: 42 
    },
    { 
      id: 4, 
      winner: '0x5678...9abc', 
      farcasterName: 'diana.eth',
      displayName: 'Diana',
      pfpUrl: 'https://i.imgur.com/placeholder4.jpg',
      amount: '0.03 ETH', 
      position: 4, 
      round: 42 
    },
    { 
      id: 5, 
      winner: '0xdef0...1234', 
      farcasterName: 'eve.crypto',
      displayName: 'Eve',
      pfpUrl: 'https://i.imgur.com/placeholder5.jpg',
      amount: '0.015 ETH', 
      position: 5, 
      round: 42 
    },
  ]

  const mockStats = {
    totalTickets: 156,
    totalWins: 3,
    totalEarned: '0.45 ETH',
    winRate: '12.5%',
    rank: 23
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <div className="bg-slate-900/95 backdrop-blur-sm border-b border-slate-800 px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">J</span>
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">JackpotGacha</h1>
              <p className="text-xs text-slate-400">Base • $0.10 tickets</p>
            </div>
          </div>
          {!loading && round && (
            <div className="text-right">
              <div className="text-sm text-slate-300">Round #{round.id.toString()}</div>
              <div className="text-xs text-slate-400">
                <Countdown endTs={round.endTs} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Messages */}
      {feedback && (
        <div className={`mx-4 mt-4 p-4 rounded-lg border ${
          feedback.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          feedback.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          <div className="flex justify-between items-start">
            <div className="text-sm">{feedback.message}</div>
            <button
              onClick={() => setFeedback(null)}
              className="ml-2 text-lg leading-none"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 pb-20">
        {loading && (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
          </div>
        )}
        
        {!loading && !round && (
          <div className="p-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
              <div className="text-amber-600 text-4xl mb-3">⚠</div>
              <div className="text-amber-800 font-semibold mb-2 text-lg">Access Restricted</div>
              <div className="text-sm text-amber-700">
                This MiniApp only works within Farcaster. 
                <br />
                Access through Warpcast or another Farcaster client.
              </div>
            </div>
          </div>
        )}

        {!loading && round && (
          <>
            {/* Pot Display */}
            <div className="p-4">
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center">
                <div className="text-3xl font-bold text-blue-400 mb-2">{potEth} ETH</div>
                <div className="text-sm text-slate-300">Current Jackpot</div>
                <div className="text-xs text-slate-400 mt-1">Top 5 winners • 85% refunds</div>
              </div>
            </div>

            {/* Tab Content */}
            {activeTab === 'tickets' && (
              <div className="p-4 space-y-4">
                {/* Buy Tickets */}
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Buy Tickets</h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={n}
                        onChange={e => setN(Math.max(1, parseInt(e.target.value||'1')))}
                        className="flex-1 px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Quantity"
                      />
                      <button 
                        onClick={buy} 
                        className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors duration-200"
                      >
                        Buy
                      </button>
                    </div>
                    {ticketWei && (
                      <div className="text-sm text-slate-300 text-center">
                        Price: {(Number((ticketWei as any)) / 1e18).toFixed(8)} ETH each
                      </div>
                    )}
                    {txHash && (
                      <div className="text-xs text-emerald-400 break-all bg-emerald-400/10 p-3 rounded-lg border border-emerald-400/20">
                        Tx: {txHash}
                      </div>
                    )}
                  </div>
                </div>

                {/* Claim Rewards */}
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Your Rewards</h3>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-emerald-400 mb-2">
                      {Number(ethers.formatEther(claimable)).toFixed(6)} ETH
                    </div>
                    <button 
                      onClick={claim} 
                      disabled={claimable==0n}
                      className="w-full px-6 py-3 bg-emerald-600 text-white font-semibold rounded-lg disabled:bg-slate-600 disabled:cursor-not-allowed hover:bg-emerald-700 transition-colors duration-200"
                    >
                      {claimable==0n ? 'Nothing to claim' : 'Claim'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'prizes' && (
              <div className="p-4 space-y-4">
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Recent Winners</h3>
                  <div className="space-y-3">
                    {mockPrizes.map((prize, index) => (
                      <div key={prize.id} className="flex items-center justify-between p-4 bg-slate-700 rounded-lg border border-slate-600">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                            index === 0 ? 'bg-amber-500 text-white' :
                            index === 1 ? 'bg-slate-400 text-white' :
                            index === 2 ? 'bg-orange-500 text-white' :
                            'bg-slate-600 text-slate-300'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex items-center gap-3">
                            <img 
                              src={prize.pfpUrl} 
                              alt={prize.displayName}
                              className="w-10 h-10 rounded-full border-2 border-slate-600"
                              onError={(e) => {
                                e.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${prize.farcasterName}`
                              }}
                            />
                            <div>
                              <div className="text-white font-medium">{prize.displayName}</div>
                              <div className="text-xs text-slate-400">@{prize.farcasterName}</div>
                              <div className="text-xs text-slate-500">Round #{prize.round}</div>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-blue-400 font-semibold">{prize.amount}</div>
                          <div className="text-xs text-slate-400">#{prize.position} place</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  {mockPrizes.length >= 2 && (
                    <button 
                      onClick={() => setShowLeaderboard(true)}
                      className="w-full mt-4 px-6 py-3 bg-slate-700 text-white font-semibold rounded-lg hover:bg-slate-600 transition-colors duration-200 border border-slate-600"
                    >
                      View Full Leaderboard
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="p-4 space-y-4">
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-6">Your Statistics</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-slate-700 rounded-lg border border-slate-600">
                      <div className="text-2xl font-bold text-blue-400">{mockStats.totalTickets}</div>
                      <div className="text-sm text-slate-300">Tickets Bought</div>
                    </div>
                    <div className="text-center p-4 bg-slate-700 rounded-lg border border-slate-600">
                      <div className="text-2xl font-bold text-emerald-400">{mockStats.totalWins}</div>
                      <div className="text-sm text-slate-300">Wins</div>
                    </div>
                    <div className="text-center p-4 bg-slate-700 rounded-lg border border-slate-600">
                      <div className="text-2xl font-bold text-blue-400">{mockStats.totalEarned}</div>
                      <div className="text-sm text-slate-300">Total Earned</div>
                    </div>
                    <div className="text-center p-4 bg-slate-700 rounded-lg border border-slate-600">
                      <div className="text-2xl font-bold text-amber-400">{mockStats.winRate}</div>
                      <div className="text-sm text-slate-300">Win Rate</div>
                    </div>
                  </div>
                  <div className="mt-6 text-center p-4 bg-slate-700 rounded-lg border border-slate-600">
                    <div className="text-lg font-semibold text-white">Global Ranking</div>
                    <div className="text-3xl font-bold text-blue-400">#{mockStats.rank}</div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-sm border-t border-slate-800 px-4 py-2">
        <div className="flex justify-around">
          <button
            onClick={() => setActiveTab('tickets')}
            className={`flex flex-col items-center py-2 px-4 rounded-lg transition-colors duration-200 ${
              activeTab === 'tickets' 
                ? 'bg-blue-600 text-white' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <TicketIcon />
            <span className="text-xs mt-1">Tickets</span>
          </button>
          <button
            onClick={() => setActiveTab('prizes')}
            className={`flex flex-col items-center py-2 px-4 rounded-lg transition-colors duration-200 ${
              activeTab === 'prizes' 
                ? 'bg-blue-600 text-white' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <TrophyIcon />
            <span className="text-xs mt-1">Prizes</span>
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center py-2 px-4 rounded-lg transition-colors duration-200 ${
              activeTab === 'profile' 
                ? 'bg-blue-600 text-white' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserIcon />
            <span className="text-xs mt-1">Profile</span>
          </button>
        </div>
      </div>

      {/* Leaderboard Modal */}
      {showLeaderboard && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-white">Leaderboard</h3>
              <button 
                onClick={() => setShowLeaderboard(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-2">
              {mockPrizes.map((prize, index) => (
                <div key={prize.id} className="flex items-center justify-between p-3 bg-slate-700 rounded-lg border border-slate-600">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      index === 0 ? 'bg-amber-500 text-white' :
                      index === 1 ? 'bg-slate-400 text-white' :
                      index === 2 ? 'bg-orange-500 text-white' :
                      'bg-slate-600 text-slate-300'
                    }`}>
                      {index + 1}
                    </div>
                    <img 
                      src={prize.pfpUrl} 
                      alt={prize.displayName}
                      className="w-8 h-8 rounded-full border border-slate-600"
                      onError={(e) => {
                        e.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${prize.farcasterName}`
                      }}
                    />
                    <div>
                      <div className="text-white font-medium">{prize.displayName}</div>
                      <div className="text-xs text-slate-400">@{prize.farcasterName}</div>
                    </div>
                  </div>
                  <div className="text-blue-400 font-semibold">{prize.amount}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
