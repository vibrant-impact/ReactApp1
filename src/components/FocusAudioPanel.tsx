import { useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, Music2, Play, Plus, Trash2, Volume2, X } from 'lucide-react';
import {
  CURATED_SPOTIFY_PLAYLISTS,
  fetchSpotifyPlaylistTitle,
  getSpotifyEmbedUrl,
  getSpotifyOpenUrl,
  parseSpotifyPlaylistId,
  PLAYLIST_NOTE_MAX_LENGTH,
  PLAYLIST_TITLE_MAX_LENGTH,
  type FocusPlaylistItem,
} from '../data/spotifyPlaylists';
import {
  CATEGORY_ACTIVE_TAB_STYLES,
  CATEGORY_BRAINWAVE_CONTEXT,
  CATEGORY_TEXT_COLORS,
  FOCUS_CATEGORIES,
  type FocusCategory,
} from '../types/focus';

interface FocusAudioPanelProps {
  selectedCategory: FocusCategory;
  customPlaylists: FocusPlaylistItem[];
  savingPlaylist: boolean;
  playlistError: string | null;
  onDismissPlaylistError: () => void;
  onAddCustomPlaylist: (input: {
    spotifyId: string;
    title: string;
    category: FocusCategory;
    note: string;
  }) => Promise<FocusPlaylistItem>;
  onDeleteCustomPlaylist: (playlistId: string) => Promise<void>;
}

/**
 * Spotify soundscapes panel pairing curated and user-saved playlists
 * with each focus category and an embedded Spotify player.
 */
export function FocusAudioPanel({
  selectedCategory,
  customPlaylists,
  savingPlaylist,
  playlistError,
  onDismissPlaylistError,
  onAddCustomPlaylist,
  onDeleteCustomPlaylist,
}: FocusAudioPanelProps) {
  const [browsingCategory, setBrowsingCategory] = useState<FocusCategory>(selectedCategory);
  const [activePlaylist, setActivePlaylist] = useState<FocusPlaylistItem>(
    () => CURATED_SPOTIFY_PLAYLISTS[selectedCategory][0]
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [targetCategory, setTargetCategory] = useState<FocusCategory>(selectedCategory);
  const [formError, setFormError] = useState<string | null>(null);
  const [resolvingTitle, setResolvingTitle] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Keep the browsed playlist tab synced when the user switches categories in the Focus Timer
  const [previousSelectedCategory, setPreviousSelectedCategory] =
    useState<FocusCategory>(selectedCategory);

  if (previousSelectedCategory !== selectedCategory) {
    setPreviousSelectedCategory(selectedCategory);
    setBrowsingCategory(selectedCategory);
    setTargetCategory(selectedCategory);
  }
  const playlistsForCategory = useMemo(() => {
    const saved = customPlaylists.filter((item) => item.category === browsingCategory);
    const curated = CURATED_SPOTIFY_PLAYLISTS[browsingCategory];
    return [...saved, ...curated];
  }, [customPlaylists, browsingCategory]);

  const categoryBrainwave = CATEGORY_BRAINWAVE_CONTEXT[browsingCategory];

  const handleOpenAddForm = () => {
    setTargetCategory(browsingCategory);
    setFormError(null);
    setShowAddForm((prev) => !prev);
  };

  const handleAddSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const spotifyId = parseSpotifyPlaylistId(urlInput);
    if (!spotifyId) {
      setFormError(
        'Paste a valid Spotify playlist link (e.g., https://open.spotify.com/playlist/...) or URI.'
      );
      return;
    }

    const alreadyInCategory = [
      ...customPlaylists.filter((p) => p.category === targetCategory),
      ...CURATED_SPOTIFY_PLAYLISTS[targetCategory],
    ].some((p) => p.spotifyId === spotifyId);

    if (alreadyInCategory) {
      setFormError(`This Spotify playlist is already listed under ${targetCategory}.`);
      return;
    }

    setFormError(null);
    let resolvedTitle = titleInput.trim();
    if (!resolvedTitle) {
      setResolvingTitle(true);
      const fetchedTitle = await fetchSpotifyPlaylistTitle(spotifyId);
      setResolvingTitle(false);
      resolvedTitle = fetchedTitle ?? `${targetCategory} Favorite Playlist`;
    }

    try {
      const created = await onAddCustomPlaylist({
        spotifyId,
        title: resolvedTitle,
        category: targetCategory,
        note: noteInput.trim(),
      });
      setBrowsingCategory(targetCategory);
      setActivePlaylist(created);
      setUrlInput('');
      setTitleInput('');
      setNoteInput('');
      setShowAddForm(false);
    } catch {
      // Error surfaced via playlistError banner
    }
  };

  const handleDelete = async (playlist: FocusPlaylistItem) => {
    setDeletingId(playlist.id);
    try {
      await onDeleteCustomPlaylist(playlist.id);
      if (activePlaylist.id === playlist.id) {
        setActivePlaylist(CURATED_SPOTIFY_PLAYLISTS[browsingCategory][0]);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="Focus Audio and Spotify Playlists"
      className="bg-white border border-[#D8E4E2] rounded-2xl overflow-hidden"
    >
      {/* Header & Category Tabs */}
      <div className="p-6 border-b border-[#E2ECEA] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Music2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Focus Soundscapes
              </h2>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className={`font-medium ${CATEGORY_TEXT_COLORS[browsingCategory]}`}>
                {browsingCategory}
              </span>
              <span aria-hidden="true">·</span>
              <span>{categoryBrainwave.stateLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{categoryBrainwave.frequencyRange}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddForm}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100/80 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Close Form
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Favorite Playlist
              </>
            )}
          </button>
        </div>

        {/* Interactive Category Switcher */}
        <div
          role="group"
          aria-label="Browse playlists by category"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#ECF2F1] rounded-lg"
        >
          {FOCUS_CATEGORIES.map((category) => {
            const active = browsingCategory === category;
            const totalInCat =
              CURATED_SPOTIFY_PLAYLISTS[category].length +
              customPlaylists.filter((p) => p.category === category).length;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setBrowsingCategory(category)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer ${
                  active
                    ? CATEGORY_ACTIVE_TAB_STYLES[category]
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{category}</span>
                <span className="font-mono tabular-nums text-slate-400">{totalInCat}</span>
              </button>
            );
          })}
        </div>

        {/* Inline Add Favorite Playlist Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-4"
          >
            <div className="sm:col-span-6 space-y-1.5">
              <label
                htmlFor="spotify-url-input"
                className="block text-xs font-medium text-slate-700"
              >
                Spotify playlist URL or URI
              </label>
              <input
                id="spotify-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="https://open.spotify.com/playlist/..."
                autoComplete="off"
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-blue-700 transition-colors"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label
                htmlFor="spotify-title-input"
                className="block text-xs font-medium text-slate-700"
              >
                Title (optional)
              </label>
              <input
                id="spotify-title-input"
                type="text"
                value={titleInput}
                maxLength={PLAYLIST_TITLE_MAX_LENGTH}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Auto-fills from Spotify"
                autoComplete="off"
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-blue-700 transition-colors"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label
                htmlFor="spotify-category-select"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="spotify-category-select"
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as FocusCategory)}
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-700 transition-colors"
              >
                {FOCUS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-8 space-y-1.5">
              <label
                htmlFor="spotify-note-input"
                className="block text-xs font-medium text-slate-700"
              >
                Listening note (optional)
              </label>
              <input
                id="spotify-note-input"
                type="text"
                value={noteInput}
                maxLength={PLAYLIST_NOTE_MAX_LENGTH}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="e.g., Great for sustained afternoon writing"
                autoComplete="off"
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-blue-700 transition-colors"
              />
            </div>

            <div className="sm:col-span-4 flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setFormError(null);
                }}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPlaylist || resolvingTitle}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {resolvingTitle
                  ? 'Looking up...'
                  : savingPlaylist
                  ? 'Saving...'
                  : `Save to ${targetCategory}`}
              </button>
            </div>

            {formError && (
              <p role="alert" className="sm:col-span-12 text-xs font-medium text-red-600">
                {formError}
              </p>
            )}
          </form>
        )}

        {playlistError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-red-800"
          >
            <span>{playlistError}</span>
            <button
              type="button"
              onClick={onDismissPlaylistError}
              aria-label="Dismiss playlist error"
              className="p-1 text-red-600 hover:text-red-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Main Split: Playlist List (Left) + Embedded Spotify Player (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Curated + Saved Favorites List */}
        <div className="lg:col-span-6 divide-y divide-slate-100">
          {playlistsForCategory.map((playlist) => {
            const isSelected = activePlaylist.spotifyId === playlist.spotifyId;
            const isDeleting = deletingId === playlist.id;
            return (
              <div
                key={playlist.id}
                className={`px-6 py-4 flex items-center justify-between gap-4 transition-colors ${
                  isSelected ? 'bg-teal-50/60' : 'hover:bg-teal-50/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActivePlaylist(playlist)}
                  className="flex-1 min-w-0 flex items-start gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-md shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-teal-700 text-white'
                        : 'bg-[#ECF2F1] text-teal-800 hover:bg-teal-100'
                    }`}
                  >
                    {isSelected ? (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    )}
                  </span>

                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-sm font-medium text-slate-900 truncate">
                      {playlist.title}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                      <span
                        className={
                          playlist.isCustom || playlist.isUserPick
                            ? 'font-medium text-teal-700'
                            : 'text-slate-500'
                        }
                      >
                        {playlist.isCustom
                          ? 'Saved favorite'
                          : playlist.isUserPick
                          ? 'Your favorite'
                          : 'Suggested'}
                      </span>
                      {playlist.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[260px] sm:max-w-[320px]">
                            {playlist.note}
                          </span>
                        </>
                      )}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={getSpotifyOpenUrl(playlist.spotifyId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${playlist.title} on Spotify`}
                    className="inline-flex items-center justify-center w-9 h-9 text-slate-400 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  {playlist.isCustom && (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDelete(playlist)}
                      aria-label={`Remove ${playlist.title}`}
                      className="inline-flex items-center justify-center w-9 h-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Embedded Spotify Player */}
        <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-[#E2ECEA] p-6 bg-[#F6FAF9] flex flex-col justify-between gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs text-slate-500">
                Loaded in player ·{' '}
                <span className={`font-medium ${CATEGORY_TEXT_COLORS[activePlaylist.category]}`}>
                  {activePlaylist.category}
                </span>
              </p>
              <p className="font-display text-base font-semibold text-slate-900 truncate">
                {activePlaylist.title}
              </p>
            </div>
            <a
              href={getSpotifyOpenUrl(activePlaylist.spotifyId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Open Spotify
            </a>
          </div>

          <iframe
            key={activePlaylist.spotifyId}
            title={`Spotify player: ${activePlaylist.title}`}
            src={getSpotifyEmbedUrl(activePlaylist.spotifyId)}
            className="w-full h-[352px] rounded-lg border-0 bg-slate-900"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />

          <p className="text-xs text-slate-500">
            Press play inside the Spotify player above to listen while your focus timer runs. Sign in to Spotify in your browser for full-length tracks.
          </p>
        </div>
      </div>
    </section>
  );
}
