import { ImageResponse } from '@vercel/og'

export const runtime = 'edge'

export async function GET() {
  const w = 1200, h = 800 // 3:2
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg,#0B1020,#0E1B40)'
        }}
      >
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', color: 'white' }}>
          <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1 }}>JackpotGacha</div>
          <div style={{ fontSize: 24, opacity: .9, marginTop: 8 }}>Social raffle on Base · $0.10 tickets</div>
          <div style={{ fontSize: 18, opacity: .75, marginTop: 12 }}>Top-5 jackpot · random 85% refunds</div>
        </div>
      </div>
    ),
    {
      width: w, height: h
    }
  )
}
