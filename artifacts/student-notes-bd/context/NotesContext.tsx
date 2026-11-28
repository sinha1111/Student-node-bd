import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { IS_DEMO, NetworkError, rpc } from "@/constants/supabase";

export interface Note {
  id: number;
  title: string;
  class: string;
  subject: string;
  description: string;
  content: string;
  file_url: string;
  uploader_name: string;
  uploader_id: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  name: string;
  points: number;
  approvedNotes: number;
}

export interface NotesFilter {
  class?: string;
  subject?: string;
  search?: string;
}

export interface UploadNoteData {
  title: string;
  class: string;
  subject: string;
  description: string;
  content: string;
}

interface NotesContextType {
  notes: Note[];
  allApprovedNotes: Note[];
  favorites: number[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  totalCount: number;
  error: string | null;
  currentFilter: NotesFilter;
  fetchNotes: (filters?: NotesFilter) => Promise<void>;
  loadMoreNotes: () => Promise<void>;
  toggleFavorite: (noteId: number) => Promise<void>;
  isFavorite: (noteId: number) => boolean;
  getFavoriteNotes: () => Note[];
  uploadNote: (data: UploadNoteData, uploaderName: string, uploaderId?: number) => Promise<void>;
  deleteNote: (noteId: number) => Promise<void>;
  getUserUploads: (userId: number) => Note[];
  getUserPoints: (userId: number) => number;
  getLeaderboardData: () => LeaderboardEntry[];
  pendingNotes: Note[];
  fetchPendingNotes: () => Promise<void>;
  approveNote: (noteId: number) => Promise<void>;
  rejectNote: (noteId: number) => Promise<void>;
}

const NotesContext = createContext<NotesContextType | null>(null);

const PAGE_SIZE = 6;

/* ─── Storage keys ────────────────────────────────────────────────────────── */
const UPLOADED_KEY  = "uploaded_notes";
const PENDING_KEY   = "pending_notes";
const FAVORITES_KEY = "favorites";
const POINTS_KEY    = "user_points";

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
function applyFilters(data: Note[], f: NotesFilter): Note[] {
  let r = data.filter((n) => n.status === "approved");
  if (f.class)   r = r.filter((n) => n.class === f.class);
  if (f.subject) r = r.filter((n) => n.subject === f.subject);
  if (f.search) {
    const q = f.search.toLowerCase();
    r = r.filter((n) =>
      n.title.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.description.toLowerCase().includes(q) ||
      n.uploader_name.toLowerCase().includes(q)
    );
  }
  return r;
}

async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

async function saveJSON(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

/* ─────────────────────────────────────────────────────────────────────────── */
export function NotesProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth();

  const [allApprovedNotes, setAllApprovedNotes] = useState<Note[]>([]);
  const [allUploadedNotes, setAllUploadedNotes] = useState<Note[]>([]);
  const [notes,            setNotes]            = useState<Note[]>([]);
  const [favorites,        setFavorites]        = useState<number[]>([]);
  const [pendingNotes,     setPendingNotes]      = useState<Note[]>([]);
  const [pointsMap,        setPointsMap]         = useState<Record<number, number>>({});
  // Server-mode: my notes + leaderboard fetched from API
  const [myNotes,          setMyNotes]           = useState<Note[]>([]);
  const [leaderboardData,  setLeaderboardData]   = useState<LeaderboardEntry[]>([]);

  const [isLoading,     setIsLoading]     = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore,       setHasMore]       = useState(false);
  const [totalCount,    setTotalCount]    = useState(0);
  const [error,         setError]         = useState<string | null>(null);
  const [currentFilter, setCurrentFilter] = useState<NotesFilter>({});

  const pageRef     = useRef(1);
  const filteredRef = useRef<Note[]>([]);

  /* ── Bootstrap ──────────────────────────────────────────────────────── */
  useEffect(() => {
    (async () => {
      const [favs, uploaded, pending, pts] = await Promise.all([
        loadJSON<number[]>(FAVORITES_KEY, []),
        loadJSON<Note[]>(UPLOADED_KEY, []),
        loadJSON<Note[]>(PENDING_KEY, []),
        loadJSON<Record<number, number>>(POINTS_KEY, {}),
      ]);

      setFavorites(favs);
      setPendingNotes(pending);
      setAllUploadedNotes(uploaded);
      setPointsMap(pts);

      const approvedUploads = uploaded.filter((n) => n.status === "approved");
      setAllApprovedNotes(approvedUploads);

      const page1 = approvedUploads.slice(0, PAGE_SIZE);
      setNotes(page1);
      filteredRef.current = approvedUploads;
      setTotalCount(approvedUploads.length);
      setHasMore(approvedUploads.length > PAGE_SIZE);
      pageRef.current = 1;
      setIsLoading(false);
    })();
  }, []);

  /* ── Auto-fetch my notes + leaderboard when user logs in/out ────────── */
  useEffect(() => {
    if (!IS_DEMO && user?.token) {
      _fetchMyNotes(user.token);
    } else if (!user) {
      setMyNotes([]);
    }
    if (!IS_DEMO) {
      _fetchLeaderboard();
    }
  }, [user?.token]);

  async function _fetchMyNotes(token: string) {
    try {
      const data = await rpc<Note[]>("my_notes", { p_token: token });
      setMyNotes(data ?? []);
    } catch {}
  }

  async function _fetchLeaderboard() {
    try {
      const data = await rpc<LeaderboardEntry[]>("leaderboard");
      setLeaderboardData((data ?? []).map((e, i) => ({ ...e, rank: e.rank ?? i + 1 })));
    } catch {}
  }

  /* ── fetchNotes ─────────────────────────────────────────────────────── */
  const fetchNotes = useCallback(async (filters: NotesFilter = {}) => {
    setIsLoading(true);
    setError(null);
    setCurrentFilter(filters);
    pageRef.current = 1;

    if (!IS_DEMO) {
      try {
        const serverNotes = (await rpc<Note[]>("get_notes", {
          p_class:   filters.class   || null,
          p_subject: filters.subject || null,
          p_search:  filters.search  || null,
        })) ?? [];
        setAllApprovedNotes(serverNotes);
        filteredRef.current = serverNotes;
        setNotes(serverNotes.slice(0, PAGE_SIZE));
        setTotalCount(serverNotes.length);
        setHasMore(serverNotes.length > PAGE_SIZE);
        setIsLoading(false);
        return;
      } catch (e) {
        setError(
          e instanceof NetworkError
            ? "ইন্টারনেট সংযোগ নেই। নোট দেখতে Internet চালু করুন।"
            : "Server থেকে notes আনা যায়নি। পরে আবার চেষ্টা করুন।",
        );
        setNotes([]); setTotalCount(0); setHasMore(false);
        setIsLoading(false);
        return;
      }
    }

    const filtered = applyFilters(allApprovedNotes, filters);
    filteredRef.current = filtered;
    setNotes(filtered.slice(0, PAGE_SIZE));
    setTotalCount(filtered.length);
    setHasMore(filtered.length > PAGE_SIZE);
    setIsLoading(false);
  }, [allApprovedNotes]);

  /* ── loadMoreNotes ──────────────────────────────────────────────────── */
  const loadMoreNotes = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    const next  = pageRef.current + 1;
    const start = pageRef.current * PAGE_SIZE;
    const slice = filteredRef.current.slice(start, start + PAGE_SIZE);
    setNotes((p) => [...p, ...slice]);
    setHasMore(start + PAGE_SIZE < filteredRef.current.length);
    pageRef.current = next;
    setIsLoadingMore(false);
  }, [isLoadingMore, hasMore]);

  /* ── Favorites ──────────────────────────────────────────────────────── */
  async function toggleFavorite(noteId: number) {
    const isCurrentlyFav = favorites.includes(noteId);
    const next = isCurrentlyFav
      ? favorites.filter((id) => id !== noteId)
      : [...favorites, noteId];
    setFavorites(next);
    await saveJSON(FAVORITES_KEY, next);

    if (user?.token && !IS_DEMO) {
      try {
        await rpc(isCurrentlyFav ? "remove_favorite" : "add_favorite", {
          p_token: user.token,
          p_note_id: noteId,
        });
      } catch {}
    }
  }

  function isFavorite(noteId: number) { return favorites.includes(noteId); }
  function getFavoriteNotes() { return allApprovedNotes.filter((n) => favorites.includes(n.id)); }

  /* ── User utilities ─────────────────────────────────────────────────── */
  function getUserPoints(userId: number): number {
    // In server mode, points come from user object (AuthContext); fall back to local map
    return pointsMap[userId] ?? 0;
  }

  function getUserUploads(userId: number): Note[] {
    if (!IS_DEMO) {
      // Return server-fetched notes for this user
      return myNotes.filter((n) => n.uploader_id === userId);
    }
    const fromUploaded = allUploadedNotes.filter((n) => n.uploader_id === userId);
    const uploadedIds  = new Set(fromUploaded.map((n) => n.id));
    const fromPending  = pendingNotes.filter((n) => n.uploader_id === userId && !uploadedIds.has(n.id));
    return [...fromUploaded, ...fromPending].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  function getLeaderboardData(): LeaderboardEntry[] {
    if (!IS_DEMO) return leaderboardData;
    // Local/demo mode
    const countMap: Record<number, { name: string; count: number }> = {};
    for (const note of allApprovedNotes) {
      if (!countMap[note.uploader_id]) countMap[note.uploader_id] = { name: note.uploader_name, count: 0 };
      countMap[note.uploader_id]!.count++;
    }
    return Object.entries(pointsMap)
      .map(([uid, pts]) => {
        const userId = Number(uid);
        return { rank: 0, userId, name: countMap[userId]?.name ?? "Student", points: pts, approvedNotes: countMap[userId]?.count ?? 0 };
      })
      .filter((e) => e.points > 0)
      .sort((a, b) => b.points - a.points || b.approvedNotes - a.approvedNotes)
      .slice(0, 10)
      .map((e, i) => ({ ...e, rank: i + 1 }));
  }

  /* ── Upload ─────────────────────────────────────────────────────────── */
  async function uploadNote(data: UploadNoteData, uploaderName: string, uploaderId: number = 0) {
    if (!IS_DEMO && user?.token) {
      const publishedNote = await rpc<Note>("upload_note", {
        p_token:       user.token,
        p_title:       data.title,
        p_class:       data.class,
        p_subject:     data.subject,
        p_description: data.description,
        p_content:     data.content,
      });
      if (publishedNote) {
        // Show the new, already-published note in the Home list immediately.
        setAllApprovedNotes((prev) => {
          const next = [publishedNote, ...prev.filter((n) => n.id !== publishedNote.id)];
          const filtered = applyFilters(next, currentFilter);
          filteredRef.current = filtered;
          setNotes(filtered.slice(0, PAGE_SIZE));
          setTotalCount(filtered.length);
          setHasMore(filtered.length > PAGE_SIZE);
          pageRef.current = 1;
          return next;
        });
      }
      await _fetchMyNotes(user.token);
      _fetchLeaderboard();
      refreshUser();      // +10 points
      return;
    }

    // Demo mode: auto-approve immediately + award 10 points
    const newNote: Note = {
      id:            Date.now(),
      title:         data.title,
      class:         data.class,
      subject:       data.subject,
      description:   data.description,
      content:       data.content,
      file_url:      "",
      uploader_name: uploaderName,
      uploader_id:   uploaderId,
      status:        "approved",
      created_at:    new Date().toISOString().slice(0, 10),
    };
    const existingUploaded = await loadJSON<Note[]>(UPLOADED_KEY, []);
    const newUploaded = [newNote, ...existingUploaded];
    setAllUploadedNotes(newUploaded);
    await saveJSON(UPLOADED_KEY, newUploaded);

    // Award 10 points
    if (uploaderId > 0) {
      const newPts = { ...pointsMap, [uploaderId]: (pointsMap[uploaderId] ?? 0) + 10 };
      setPointsMap(newPts);
      await saveJSON(POINTS_KEY, newPts);
    }

    setAllApprovedNotes((prev) => {
      const next = [newNote, ...prev];
      filteredRef.current = applyFilters(next, currentFilter);
      setNotes(filteredRef.current.slice(0, PAGE_SIZE));
      setTotalCount(filteredRef.current.length);
      return next;
    });
  }

  /* ── Delete a note ──────────────────────────────────────────────────── */
  async function deleteNote(noteId: number) {
    if (!IS_DEMO && user?.token) {
      await rpc("delete_note", { p_token: user.token, p_note_id: noteId });

      setMyNotes((prev) => prev.filter((note) => note.id !== noteId));
    } else {
      const uploaded = await loadJSON<Note[]>(UPLOADED_KEY, []);
      const pending = await loadJSON<Note[]>(PENDING_KEY, []);
      const nextUploaded = uploaded.filter((note) => note.id !== noteId);
      const nextPending = pending.filter((note) => note.id !== noteId);
      await Promise.all([
        saveJSON(UPLOADED_KEY, nextUploaded),
        saveJSON(PENDING_KEY, nextPending),
      ]);
      setAllUploadedNotes(nextUploaded);
      setPendingNotes(nextPending);
    }

    const nextFavorites = favorites.filter((id) => id !== noteId);
    if (nextFavorites.length !== favorites.length) {
      setFavorites(nextFavorites);
      await saveJSON(FAVORITES_KEY, nextFavorites);
    }
    setAllApprovedNotes((prev) => {
      const next = prev.filter((note) => note.id !== noteId);
      const filtered = applyFilters(next, currentFilter);
      filteredRef.current = filtered;
      setNotes(filtered.slice(0, PAGE_SIZE));
      setTotalCount(filtered.length);
      setHasMore(filtered.length > PAGE_SIZE);
      pageRef.current = 1;
      return next;
    });
  }

  /* ── Admin ──────────────────────────────────────────────────────────── */
  async function fetchPendingNotes() {
    if (!IS_DEMO && user?.token) {
      try {
        setPendingNotes((await rpc<Note[]>("admin_pending", { p_token: user.token })) ?? []);
        return;
      } catch {}
    }
    const stored = await loadJSON<Note[]>(PENDING_KEY, []);
    setPendingNotes(stored);
  }

  async function approveNote(noteId: number) {
    if (!IS_DEMO && user?.token) {
      try {
        await rpc("admin_approve", { p_token: user.token, p_note_id: noteId });
        _fetchLeaderboard();      // points changed
      } catch {}
    }

    const pending    = pendingNotes.find((n) => n.id === noteId);
    const newPending = pendingNotes.filter((n) => n.id !== noteId);
    setPendingNotes(newPending);
    await saveJSON(PENDING_KEY, newPending);

    if (pending && IS_DEMO) {
      const approved    = { ...pending, status: "approved" as const };
      const uploaded    = await loadJSON<Note[]>(UPLOADED_KEY, []);
      const newUploaded = [...uploaded.filter((n) => n.id !== noteId), approved];
      await saveJSON(UPLOADED_KEY, newUploaded);
      setAllUploadedNotes(newUploaded);

      if (pending.uploader_id > 0) {
        const newPts = { ...pointsMap, [pending.uploader_id]: (pointsMap[pending.uploader_id] ?? 0) + 10 };
        setPointsMap(newPts);
        await saveJSON(POINTS_KEY, newPts);
      }

      setAllApprovedNotes((prev) => {
        const next = [...prev, approved];
        const filtered = applyFilters(next, currentFilter);
        filteredRef.current = filtered;
        setNotes(filtered.slice(0, PAGE_SIZE));
        setTotalCount(filtered.length);
        setHasMore(filtered.length > PAGE_SIZE);
        pageRef.current = 1;
        return next;
      });
    }
  }

  async function rejectNote(noteId: number) {
    if (!IS_DEMO && user?.token) {
      try { await rpc("admin_reject", { p_token: user.token, p_note_id: noteId }); } catch {}
    }

    if (IS_DEMO) {
      const rejectedNote = pendingNotes.find((n) => n.id === noteId);
      if (rejectedNote) {
        const rejected    = { ...rejectedNote, status: "rejected" as const };
        const uploaded    = await loadJSON<Note[]>(UPLOADED_KEY, []);
        const newUploaded = [...uploaded.filter((n) => n.id !== noteId), rejected];
        await saveJSON(UPLOADED_KEY, newUploaded);
        setAllUploadedNotes(newUploaded);
      }
    }

    const newPending = pendingNotes.filter((n) => n.id !== noteId);
    setPendingNotes(newPending);
    await saveJSON(PENDING_KEY, newPending);
  }

  return (
    <NotesContext.Provider value={{
      notes, allApprovedNotes, favorites,
      isLoading, isLoadingMore, hasMore, totalCount, error, currentFilter,
      fetchNotes, loadMoreNotes,
      toggleFavorite, isFavorite, getFavoriteNotes,
      uploadNote, deleteNote, getUserUploads, getUserPoints, getLeaderboardData,
      pendingNotes, fetchPendingNotes, approveNote, rejectNote,
    }}>
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useNotes must be used within NotesProvider");
  return ctx;
}
