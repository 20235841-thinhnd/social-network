const KEY = 'circlo_mock_comment_likes_v1';

function readLikes(): Map<string, Set<string>> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(saved)) return new Map();
    const entries = saved.filter(
      (entry): entry is [string, string[]] =>
        Array.isArray(entry) &&
        entry.length === 2 &&
        typeof entry[0] === 'string' &&
        Array.isArray(entry[1]) &&
        entry[1].every(id => typeof id === 'string')
    );
    return new Map(entries.map(([id, users]) => [id, new Set(users)]));
  } catch {
    return new Map();
  }
}

export function mockCommentLikeState(id: string, viewerId: string) {
  const likers = readLikes().get(id);
  return { likesCount: likers?.size ?? 0, isLiked: Boolean(likers?.has(viewerId)) };
}

export function setMockCommentLike(id: string, viewerId: string, liked: boolean) {
  const state = readLikes();
  const likers = new Set(state.get(id));
  if (liked) likers.add(viewerId);
  else likers.delete(viewerId);
  state.set(id, likers);
  try {
    localStorage.setItem(KEY, JSON.stringify([...state].map(([key, ids]) => [key, [...ids]])));
  } catch {
    throw {
      status: 413,
      message: 'Could not save this like. Check browser storage and try again.',
    };
  }
  return { id, likesCount: likers.size, isLiked: likers.has(viewerId) };
}
