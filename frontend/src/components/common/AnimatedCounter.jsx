import { useEffect, useRef, useState } from 'react'

export default function AnimatedCounter({ value, duration = 900, prefix = '', suffix = '' }) {
  const [displayValue, setDisplayValue] = useState(0)
  const prevValue = useRef(0)
  const frameRef = useRef(null)

  useEffect(() => {
    const numericValue = typeof value === 'number' ? value : parseFloat(String(value).replace(/[^0-9.]/g, '')) || 0
    const startValue = prevValue.current
    const startTime = performance.now()

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = startValue + (numericValue - startValue) * eased
      setDisplayValue(current)
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate)
      } else {
        prevValue.current = numericValue
      }
    }

    frameRef.current = requestAnimationFrame(animate)
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [value, duration])

  const formatted = Number.isInteger(displayValue) || displayValue > 100
    ? Math.round(displayValue).toLocaleString()
    : displayValue.toFixed(1)

  return (
    <span>{prefix}{formatted}{suffix}</span>
  )
}
