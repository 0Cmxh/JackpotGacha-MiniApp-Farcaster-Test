import { ethers } from 'ethers'
import abi from './jackpotgacha.abi.json'

export const BASE_CHAIN_ID = 8453

export function getContract(signerOrProvider: ethers.Signer | ethers.Provider | ethers.JsonRpcProvider) {
  const addr = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as string
  console.log('📄 Creating contract instance:', {
    address: addr,
    hasProvider: !!signerOrProvider,
    providerType: signerOrProvider.constructor.name
  })

  if (!addr) {
    console.error('❌ Missing NEXT_PUBLIC_CONTRACT_ADDRESS environment variable')
    throw new Error('Missing NEXT_PUBLIC_CONTRACT_ADDRESS')
  }

  console.log('✅ Contract instance created successfully')
  return new ethers.Contract(addr, abi as any, signerOrProvider)
}
