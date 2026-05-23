import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes safely (Shadcn-style). */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
