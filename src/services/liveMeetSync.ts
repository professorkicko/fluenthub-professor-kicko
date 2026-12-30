import { normalizeMeetingUrl } from '../utils/classroom'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '')
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const CLOUD_MEET_DEFAULT_KEY = 'default'

export interface CloudMeetLinkRow {
  target_key: string
  meeting_url: string
  updated_at?: string
}

export function isCloudMeetSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

/**
 * Fetches live Google Meet links from Supabase (`public.live_meeting_links`)
 * when cloud sync env vars are configured. Returns null when running in local-only mode.
 */
export async function fetchCloudMeetLinks(): Promise<Record<string, string> | null> {
  if (!isCloudMeetSyncConfigured() || typeof fetch !== 'function') {
    return null
  }
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/live_meeting_links?select=target_key,meeting_url,updated_at`,
      {
        method: 'GET',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Accept: 'application/json',
        },
      },
    )
    if (!response.ok) return null
    const rows = (await response.json()) as unknown
    if (!Array.isArray(rows)) return null
    const map: Record<string, string> = {}
    for (const item of rows) {
      if (
        item &&
        typeof item === 'object' &&
        'target_key' in item &&
        'meeting_url' in item &&
        typeof (item as CloudMeetLinkRow).target_key === 'string' &&
        typeof (item as CloudMeetLinkRow).meeting_url === 'string'
      ) {
        const key = (item as CloudMeetLinkRow).target_key.trim()
        const url = normalizeMeetingUrl((item as CloudMeetLinkRow).meeting_url)
        if (key) {
          map[key] = url
        }
      }
    }
    return map
  } catch {
    return null
  }
}

/**
 * Publishes or clears a live Google Meet link in Supabase (`public.live_meeting_links`)
 * so any student device receives it automatically within seconds.
 */
export async function publishMeetLinkToCloud(
  targetKey: string,
  meetingUrl: string,
): Promise<boolean> {
  if (!isCloudMeetSyncConfigured() || typeof fetch !== 'function') {
    return false
  }
  const cleanKey = targetKey.trim()
  if (!cleanKey) return false
  const normalizedUrl = normalizeMeetingUrl(meetingUrl)

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/live_meeting_links?on_conflict=target_key`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          target_key: cleanKey,
          meeting_url: normalizedUrl,
          updated_at: new Date().toISOString(),
        }),
      },
    )
    return response.ok
  } catch {
    return false
  }
}
