'use client'
import React, { useEffect, useState } from 'react'

export default function Countdown({ endTs }: { endTs: bigint }) {
  const [now, setNow] = useState<number>(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const end = Number(endTs) * 1000
  const remain = Math.max(0, end - now)
  const hrs = Math.floor(remain / 3600000)
  const mins = Math.floor((remain % 3600000) / 60000)
  const secs = Math.floor((remain % 60000) / 1000)
  const padded = (n:number)=> String(n).padStart(2, '0')
  return <div className="text-sm text-slate-300">{padded(hrs)}:{padded(mins)}:{padded(secs)}</div>
}
