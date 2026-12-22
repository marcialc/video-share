export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-mark" style={{ width: size, height: size, borderRadius: size * 0.28 }} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7 11a3 3 0 0 1 3-3h14v5H12v12H7V11Z" fill="currentColor" />
      <path d="m18 17 9 5-9 5V17Z" fill="currentColor" />
    </svg>
  )
}

export function Brand() {
  return (
    <a href="/" className="brand" aria-label="Frame home">
      <BrandMark />
      <span>Frame</span>
    </a>
  )
}
