import type { ClassValue } from 'clsx'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Combine conditional classes and resolve conflicting Tailwind utilities.
 *
 * @param inputs Class names, arrays, or conditional values accepted by clsx.
 * @returns A merged class string suitable for className.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
