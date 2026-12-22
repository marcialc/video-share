import { useState } from 'react'

/** Keeps the last non-null value so a dialog can finish its exit animation with its content intact. */
export function useLast<T>(value: T | null): T | null {
  const [last, setLast] = useState(value)
  if (value !== null && value !== last) setLast(value)
  return value ?? last
}
