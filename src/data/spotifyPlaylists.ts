import type { FocusCategory } from '../types/focus';

// Validation constraints for user-added Spotify playlists
export const PLAYLIST_TITLE_MAX_LENGTH = 120;
export const PLAYLIST_NOTE_MAX_LENGTH = 180;
export const SPOTIFY_ID_PATTERN = /^[a-zA-Z0-9]{10,40}$/;

export interface FocusPlaylistItem {
  id: string;
  spotifyId: string;
  title: string;
  category: FocusCategory;
  note: string;
  isCustom: boolean;
  isUserPick?: boolean;
  createdAtMs?: number;
}

export const CURATED_SPOTIFY_PLAYLISTS: Record<FocusCategory, readonly FocusPlaylistItem[]> = {
  Work: [
    {
      id: 'curated_work_1',
      spotifyId: '0EncHaaOPWyUSvpvwFRaS2',
      title: 'Focus Frequency / Brain Music',
      category: 'Work',
      note: 'Frequency-tuned tracks built for sustained analytical flow.',
      isCustom: false,
      isUserPick: true,
    },
    {
      id: 'curated_work_2',
      spotifyId: '37i9dQZF1DWXLeA8Omikj7',
      title: 'Brain Food',
      category: 'Work',
      note: 'Minimal electronic and rhythmic beats for active problem-solving.',
      isCustom: false,
    },
    {
      id: 'curated_work_3',
      spotifyId: '37i9dQZF1DWZeKCadgRdKQ',
      title: 'Deep Focus',
      category: 'Work',
      note: 'Atmospheric ambient and post-rock for distraction-free execution.',
      isCustom: false,
    },
    {
      id: 'curated_work_4',
      spotifyId: '37i9dQZF1DX3PFzdbtx1Us',
      title: 'Music for Concentration',
      category: 'Work',
      note: 'Minimalist instrumental compositions calibrated for output.',
      isCustom: false,
    },
    {
      id: 'curated_work_5',
      spotifyId: '37i9dQZF1DX0SM0LYsmbMT',
      title: 'Jazz Vibes',
      category: 'Work',
      note: 'Steady instrumental grooves to maintain workday momentum.',
      isCustom: false,
    },
  ],
  Study: [
    {
      id: 'curated_study_1',
      spotifyId: '37i9dQZF1DX8NTLI2TtZa6',
      title: 'Intense Studying',
      category: 'Study',
      note: 'Focused classical piano and strings for deep reading and retention.',
      isCustom: false,
    },
    {
      id: 'curated_study_2',
      spotifyId: '37i9dQZF1DX9sIqqvKsjG8',
      title: 'Instrumental Study',
      category: 'Study',
      note: 'Soft acoustic and instrumental pieces for calm, steady comprehension.',
      isCustom: false,
    },
    {
      id: 'curated_study_3',
      spotifyId: '37i9dQZF1DWWQRwui0ExPn',
      title: 'Lofi Beats',
      category: 'Study',
      note: 'Warm, unhurried beats that keep you anchored without fatigue.',
      isCustom: false,
    },
    {
      id: 'curated_study_4',
      spotifyId: '37i9dQZF1DX8Uebhn9wzrS',
      title: 'Chill Lofi Study Beats',
      category: 'Study',
      note: 'Mellow instrumental rhythms suited for writing and note review.',
      isCustom: false,
    },
    {
      id: 'curated_study_5',
      spotifyId: '37i9dQZF1DX4sWSpwq3LiO',
      title: 'Peaceful Piano',
      category: 'Study',
      note: 'Quiet solo piano for sustained reading without zoning out.',
      isCustom: false,
    },
  ],
  Meditation: [
    {
      id: 'curated_meditation_1',
      spotifyId: '70tCJ9eJmQ9nYKwqY3M2JN',
      title: 'Psybient: Chill Psychedelic Space Ambient',
      category: 'Meditation',
      note: 'Expansive space ambient ideal for theta daydreaming and insight.',
      isCustom: false,
      isUserPick: true,
    },
    {
      id: 'curated_meditation_2',
      spotifyId: '3FPeklkvCUITplJr6YUlMZ',
      title: 'Nervous System Reset for Deep Sleep',
      category: 'Meditation',
      note: 'Slow, restorative textures to downshift stress and quiet mental noise.',
      isCustom: false,
      isUserPick: true,
    },
    {
      id: 'curated_meditation_3',
      spotifyId: '37i9dQZF1DWZqd5JICZI0u',
      title: 'Peaceful Meditation',
      category: 'Meditation',
      note: 'Gentle resonant soundscapes to breathe and clear mental clutter.',
      isCustom: false,
    },
    {
      id: 'curated_meditation_4',
      spotifyId: '37i9dQZF1DX3Ogo9pFvBkY',
      title: 'Ambient Relaxation',
      category: 'Meditation',
      note: 'Drifting ambient horizons for open, associative thinking.',
      isCustom: false,
    },
    {
      id: 'curated_meditation_5',
      spotifyId: '37i9dQZF1DX9uKNf5jGX6m',
      title: 'Yoga & Meditation',
      category: 'Meditation',
      note: 'Balanced acoustic serenity for mindful reflection and calm clarity.',
      isCustom: false,
    },
  ],
  Exercise: [
    {
      id: 'curated_exercise_1',
      spotifyId: '37i9dQZF1DWUSyphfcc6aL',
      title: 'Workout Beats',
      category: 'Exercise',
      note: 'Driving electronic tempos to lock into steady physical cadence.',
      isCustom: false,
    },
    {
      id: 'curated_exercise_2',
      spotifyId: '37i9dQZF1DX76Wlfdnj7AP',
      title: 'Beast Mode',
      category: 'Exercise',
      note: 'High-intensity tracks built for heavy lifts and peak effort.',
      isCustom: false,
    },
    {
      id: 'curated_exercise_3',
      spotifyId: '37i9dQZF1DXdxcBWuJkbcy',
      title: 'Gym Hits',
      category: 'Exercise',
      note: 'Upbeat training energy to sustain output through every set.',
      isCustom: false,
    },
    {
      id: 'curated_exercise_4',
      spotifyId: '37i9dQZF1DX32NsLKyzScr',
      title: 'Power Hour',
      category: 'Exercise',
      note: 'Nonstop rhythmic momentum for cardio and endurance intervals.',
      isCustom: false,
    },
    {
      id: 'curated_exercise_5',
      spotifyId: '37i9dQZF1DX70RN3TfWWJh',
      title: 'Workout',
      category: 'Exercise',
      note: 'Balanced high-energy mixes for warmups, training, and cooldowns.',
      isCustom: false,
    },
  ],
};

/**
 * Extracts a Spotify playlist ID from a standard URL, embed URL,
 * Spotify URI, or raw alphanumeric ID string.
 */
export function parseSpotifyPlaylistId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Match open.spotify.com/playlist/{id} or open.spotify.com/embed/playlist/{id}
  const urlMatch = trimmed.match(
    /spotify\.com\/(?:embed\/)?(?:user\/[^/]+\/)?playlist\/([a-zA-Z0-9]{10,40})/i
  );
  if (urlMatch && SPOTIFY_ID_PATTERN.test(urlMatch[1])) {
    return urlMatch[1];
  }

  // Match spotify:playlist:{id}
  const uriMatch = trimmed.match(/spotify:playlist:([a-zA-Z0-9]{10,40})/i);
  if (uriMatch && SPOTIFY_ID_PATTERN.test(uriMatch[1])) {
    return uriMatch[1];
  }

  // Match raw alphanumeric Spotify playlist ID
  if (SPOTIFY_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Trims and caps a playlist title to PLAYLIST_TITLE_MAX_LENGTH.
 */
export function sanitizePlaylistTitle(raw: string): string {
  return raw.trim().slice(0, PLAYLIST_TITLE_MAX_LENGTH);
}

/**
 * Trims and caps a playlist listening note to PLAYLIST_NOTE_MAX_LENGTH.
 */
export function sanitizePlaylistNote(raw: string): string {
  return raw.trim().slice(0, PLAYLIST_NOTE_MAX_LENGTH);
}

/**
 * Generates a unique local ID for a user-saved playlist entry.
 */
export function generatePlaylistDocId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `pl_${Date.now()}_${randomPart}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

/**
 * Builds the official Spotify iframe embed URL for a playlist ID.
 */
export function getSpotifyEmbedUrl(spotifyId: string): string {
  return `https://open.spotify.com/embed/playlist/${encodeURIComponent(spotifyId)}?utm_source=generator`;
}

/**
 * Builds the external Spotify web link for a playlist ID.
 */
export function getSpotifyOpenUrl(spotifyId: string): string {
  return `https://open.spotify.com/playlist/${encodeURIComponent(spotifyId)}`;
}

/**
 * Fetches a playlist's display title via Spotify's public oEmbed endpoint.
 * Returns null if the request fails or no title is found.
 */
export async function fetchSpotifyPlaylistTitle(spotifyId: string): Promise<string | null> {
  try {
    const endpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(
      `https://open.spotify.com/playlist/${spotifyId}`
    )}`;
    const response = await fetch(endpoint);
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown };
    if (typeof data.title === 'string' && data.title.trim().length > 0) {
      return sanitizePlaylistTitle(data.title);
    }
    return null;
  } catch {
    return null;
  }
}
