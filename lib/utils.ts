import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Sanitize user input for Supabase .ilike() / .or() filters.
 * Escapes Postgres LIKE pattern characters to prevent pattern injection.
 */
export function sanitizeSearchInput(input: string): string {
  return input
    // Drop characters that carry meaning in a PostgREST `.or()` filter string;
    // left in, a search like "a,b" or "x)" breaks the query or adds filters.
    .replace(/[,()"]/g, ' ')
    .trim()
    .slice(0, 100)
    .replace(/\\/g, '\\\\')  // Escape backslashes first
    .replace(/%/g, '\\%')    // Escape percent signs
    .replace(/_/g, '\\_');   // Escape underscores
}
