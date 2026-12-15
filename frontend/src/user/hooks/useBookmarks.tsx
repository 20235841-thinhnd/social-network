import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Post } from '../types';

interface SavedPost {
  post: Post;
  savedAt: string;
}

interface BookmarksContextValue {
  savedPosts: SavedPost[];
  isSaved: (postId: string) => boolean;
  toggle: (post: Post) => void;
  remove: (postId: string) => void;
}

const BookmarksContext = createContext<BookmarksContextValue | null>(null);

// UI preview only. UserLayout remounts this provider when the account changes.
// No API or persistent storage is used for bookmarks yet.
export function BookmarksProvider({ children }: { children: ReactNode }) {
  const [savedPosts, setSavedPosts] = useState<SavedPost[]>([]);
  const toggle = useCallback((post: Post) => {
    setSavedPosts(current =>
      current.some(entry => entry.post.id === post.id)
        ? current.filter(entry => entry.post.id !== post.id)
        : [
            {
              post: { ...post, author: { ...post.author } },
              savedAt: new Date().toISOString(),
            },
            ...current,
          ]
    );
  }, []);
  const remove = useCallback((postId: string) => {
    setSavedPosts(current => current.filter(entry => entry.post.id !== postId));
  }, []);
  const value = useMemo(
    () => ({
      savedPosts,
      isSaved: (postId: string) => savedPosts.some(entry => entry.post.id === postId),
      toggle,
      remove,
    }),
    [savedPosts, toggle, remove]
  );

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
}

export function useBookmarks() {
  const context = useContext(BookmarksContext);
  if (!context) throw new Error('useBookmarks must be used within BookmarksProvider');
  return context;
}
