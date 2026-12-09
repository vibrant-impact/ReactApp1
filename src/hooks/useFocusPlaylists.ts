import { useCallback, useState } from 'react';
import {
  generatePlaylistDocId,
  sanitizePlaylistNote,
  sanitizePlaylistTitle,
  SPOTIFY_ID_PATTERN,
  type FocusPlaylistItem,
} from '../data/spotifyPlaylists';
import { isFocusCategory, type FocusCategory } from '../types/focus';

const LOCAL_PLAYLISTS_KEY = 'syncstate_focus_playlists_v1';

/**
 * Reads and validates user-saved Spotify playlists from browser localStorage.
 */
function readLocalPlaylists(): FocusPlaylistItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PLAYLISTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is FocusPlaylistItem => {
        return (
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.spotifyId === 'string' &&
          SPOTIFY_ID_PATTERN.test(item.spotifyId) &&
          typeof item.title === 'string' &&
          typeof item.category === 'string' &&
          isFocusCategory(item.category)
        );
      })
      .map((item) => ({
        ...item,
        note: typeof item.note === 'string' ? item.note : '',
        isCustom: true,
      }))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

/**
 * Persists user-saved Spotify playlists to browser localStorage.
 */
function writeLocalPlaylists(items: FocusPlaylistItem[]) {
  try {
    window.localStorage.setItem(LOCAL_PLAYLISTS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

export interface AddPlaylistInput {
  spotifyId: string;
  title: string;
  category: FocusCategory;
  note: string;
}

/**
 * Custom hook managing user-added Spotify playlists in localStorage.
 */
export function useFocusPlaylists() {
  const [customPlaylists, setCustomPlaylists] = useState<FocusPlaylistItem[]>(() =>
    readLocalPlaylists()
  );
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [playlistError, setPlaylistError] = useState<string | null>(null);

  /**
   * Adds a new custom Spotify playlist and saves it to localStorage.
   */
  const addCustomPlaylist = useCallback(
    async ({ spotifyId, title, category, note }: AddPlaylistInput): Promise<FocusPlaylistItem> => {
      if (!SPOTIFY_ID_PATTERN.test(spotifyId)) {
        const message = 'Invalid Spotify playlist link.';
        setPlaylistError(message);
        throw new Error(message);
      }

      setSavingPlaylist(true);
      setPlaylistError(null);

      try {
        const newEntry: FocusPlaylistItem = {
          id: generatePlaylistDocId(),
          spotifyId,
          title: sanitizePlaylistTitle(title) || 'My Spotify Playlist',
          category,
          note: sanitizePlaylistNote(note),
          isCustom: true,
          createdAtMs: Date.now(),
        };

        setCustomPlaylists((previousPlaylists) => {
          const updatedPlaylists = [newEntry, ...previousPlaylists];
          writeLocalPlaylists(updatedPlaylists);
          return updatedPlaylists;
        });

        return newEntry;
      } finally {
        setSavingPlaylist(false);
      }
    },
    []
  );

  /**
   * Deletes a custom Spotify playlist by ID.
   */
  const deleteCustomPlaylist = useCallback(async (playlistId: string) => {
    setCustomPlaylists((previousPlaylists) => {
      const updatedPlaylists = previousPlaylists.filter((item) => item.id !== playlistId);
      writeLocalPlaylists(updatedPlaylists);
      return updatedPlaylists;
    });
  }, []);

  /**
   * Clears any active playlist error banner.
   */
  const dismissPlaylistError = useCallback(() => {
    setPlaylistError(null);
  }, []);

  return {
    customPlaylists,
    savingPlaylist,
    playlistError,
    dismissPlaylistError,
    addCustomPlaylist,
    deleteCustomPlaylist,
  };
}