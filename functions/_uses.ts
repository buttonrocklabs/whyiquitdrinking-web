import { isUseKey } from '../shared/consent'

/**
 * The use keys the contributor ticked, in the stored order. A story from before the
 * consent table agreed to the site use only. Stored text that is not a JSON array of
 * known keys yields no uses, so it can never open a pin or board use by accident.
 */
export function parseUses(stored: string | null): string[] {
  if (stored === null) return ['site']
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.filter(isUseKey) : []
  } catch {
    return []
  }
}
