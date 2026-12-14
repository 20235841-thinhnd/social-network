import { Camera, MapPin, MessageCircle, Pencil, Trash2, UsersRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Link,
  useBeforeUnload,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from '../components/ui';
import { PostCard } from '../components/PostCard';
import { FollowButton } from '../components/FollowButton';
import { FriendButton } from '../components/FriendButton';
import { useAuth } from '../hooks/useAuth';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useImageSelection } from '../hooks/useImageSelection';
import {
  useConnections,
  useStartConversation,
  useUpdateProfile,
  useUser,
  useUserPosts,
} from '../hooks/useSocialQueries';
import type { UpdateProfileInput } from '../types';
import { asApiError, getErrorMessage } from '../services/api/apiClient';
import { formatImageSize, prepareImageValue } from '../services/media/images';
import { IMAGE_ACCEPT, IMAGE_REQUIREMENTS } from '../constants/images';
import { uniqueItems } from '../utils/pagination';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { API_CONFIG } from '../constants/config';
import {
  assertCurrentSocialScope,
  captureSocialScope,
  isCurrentSocialScope,
} from '../hooks/socialCache';

export function ProfilePage() {
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const id = useParams().id ?? me?.id ?? '';
  const profile = useUser(id);
  const startConversation = useStartConversation();
  const posts = useUserPosts(id);
  const location = useLocation();
  const scrolledTo = useRef('');
  const [list, setList] = useState<'followers' | 'following' | null>(null);
  const connections = useConnections(id, list ?? 'followers', {
    enabled: Boolean(list) && Boolean(profile.data),
  });
  useEffect(() => {
    setList(null);
  }, [id]);
  useEffect(() => {
    const key = `${id}${location.hash}`;
    if (!location.hash.startsWith('#post-') || scrolledTo.current === key) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      target.scrollIntoView({ block: 'start' });
      scrolledTo.current = key;
    }
  }, [id, location.hash, posts.data]);
  if (profile.isLoading) return <LoadingState label="Loading profile…" />;
  if (profile.isError && !profile.data && asApiError(profile.error).status !== 404)
    return (
      <ErrorNotice
        message={getErrorMessage(profile.error, 'Could not load this profile. Please try again.')}
        onRetry={() => void profile.refetch()}
        retrying={profile.isFetching}
      />
    );
  if (!profile.data)
    return (
      <EmptyState
        icon={<UsersRound />}
        title="Profile not found"
        description="This user may no longer be available."
      />
    );
  const user = profile.data;
  const own = me?.id === user.id;
  const connectionPreview = uniqueItems(
    connections.data?.pages.flatMap(page => page.data) ?? []
  ).slice(0, 6);
  const connectionTotal =
    connections.data?.pages.at(-1)?.meta.total ??
    (list === 'following' ? user.followingCount : user.followersCount);
  return (
    <div className="pb-20 lg:pb-0">
      {profile.isError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(
            profile.error,
            'Could not refresh this profile. Please try again.'
          )}
          onRetry={() => void profile.refetch()}
          retrying={profile.isFetching}
        />
      )}
      <Card className="overflow-hidden">
        <div className="h-44 bg-gradient-to-br from-violet-500 to-fuchsia-500 sm:h-60">
          {user.cover && (
            <ImageWithFallback
              src={user.cover}
              alt={`${user.name}'s cover`}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="px-5 pb-6 sm:px-7">
          <div className="-mt-14 flex items-end justify-between gap-3">
            <Avatar src={user.avatar} name={user.name} size="xl" />
            {own ? (
              <Link to="/profile/edit">
                <Button variant="secondary">
                  <Pencil className="size-4" />
                  Edit profile
                </Button>
              </Link>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  loading={startConversation.isPending}
                  onClick={() =>
                    void startConversation.mutateAsync(user.id).then(conv => {
                      navigate(`/messages?conversationId=${encodeURIComponent(conv.id)}`);
                    })
                  }
                >
                  <MessageCircle className="size-4" />
                  Message
                </Button>
                <FriendButton user={user} />
                <FollowButton key={user.id} user={user} showIcon />
              </div>
            )}
          </div>
          <h1 className="mt-4 break-words text-2xl font-bold text-slate-950">{user.name}</h1>
          <p className="break-words text-sm text-slate-500">@{user.username}</p>
          <p className="mt-4 max-w-xl whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
            {user.bio || 'No bio yet.'}
          </p>
          {user.location && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="size-4" />
              {user.location}
            </p>
          )}
          <div className="mt-5 flex gap-6">
            <button onClick={() => setList('followers')} className="text-sm text-slate-500">
              <strong className="text-slate-900">{user.followersCount.toLocaleString()}</strong>{' '}
              followers
            </button>
            <button onClick={() => setList('following')} className="text-sm text-slate-500">
              <strong className="text-slate-900">{user.followingCount.toLocaleString()}</strong>{' '}
              following
            </button>
          </div>
        </div>
      </Card>
      <h2 className="mb-4 mt-7 text-lg font-bold text-slate-900">Posts</h2>
      {posts.isError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(posts.error, 'Could not load posts. Please try again.')}
          onRetry={() => void posts.refetch()}
          retrying={posts.isFetching}
        />
      )}
      {posts.isLoading ? (
        <LoadingState />
      ) : posts.data?.length ? (
        <div className="space-y-5">
          {posts.data.map(post => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : !posts.isError ? (
        <EmptyState
          icon={<Pencil />}
          title="No posts yet"
          description="When this person shares something, it will appear here."
        />
      ) : null}
      <Modal
        open={Boolean(list)}
        onClose={() => setList(null)}
        title={list === 'followers' ? 'Followers' : 'Following'}
      >
        {connections.isLoading ? (
          <LoadingState />
        ) : (
          <div className="space-y-2">
            {connections.isError && !connections.isFetchNextPageError && (
              <ErrorNotice
                message={getErrorMessage(
                  connections.error,
                  `Could not load ${list}. Please try again.`
                )}
                onRetry={() => {
                  if (!connections.isPaginationBlocked)
                    void connections.refetch({ cancelRefetch: false });
                }}
                retrying={connections.isFetching || connections.isPaginationBlocked}
              />
            )}
            {!connections.isError &&
              !connectionPreview.length &&
              connectionTotal === 0 &&
              !connections.isFetching &&
              !connections.isPaginationBlocked && (
                <p className="py-4 text-center text-sm text-slate-500">No {list} yet.</p>
              )}
            {!connectionPreview.length &&
              (connections.isFetching || connections.isPaginationBlocked) && (
                <p role="status" className="py-4 text-center text-sm text-slate-500">
                  Updating connections…
                </p>
              )}
            {!connections.isError &&
              !connectionPreview.length &&
              connectionTotal > 0 &&
              !connections.isFetching &&
              !connections.isPaginationBlocked && (
                <p className="py-4 text-center text-sm text-slate-500">
                  Open the full list to load these accounts.
                </p>
              )}
            {connectionPreview.length > 0 && (
              <>
                <p className="text-xs text-slate-500">
                  Showing {connectionPreview.length.toLocaleString()} of{' '}
                  {connectionTotal.toLocaleString()} {list}
                </p>
                <div className="max-h-[min(20rem,45dvh)] space-y-2 overflow-y-auto pr-1">
                  {connectionPreview.map(person => (
                    <Link
                      onClick={() => setList(null)}
                      key={person.id}
                      to={`/profile/${person.id}`}
                      className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50"
                    >
                      <Avatar src={person.avatar} name={person.name} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{person.name}</p>
                        <p className="truncate text-xs text-slate-500">@{person.username}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
            <Link
              to={`/profile/${id}/${list}`}
              onClick={() => setList(null)}
              className="mt-3 block rounded-xl bg-violet-50 px-4 py-2.5 text-center text-sm font-bold text-violet-700 hover:bg-violet-100"
            >
              View all {list}
            </Link>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function EditProfilePage() {
  const { user, setUser } = useAuth();
  const client = useQueryClient();
  const navigate = useNavigate();
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const saveAction = useAsyncAction();
  const avatar = useImageSelection(user?.avatar);
  const cover = useImageSelection(user?.cover);
  const imagePending = avatar.pending || cover.pending;
  const busy = saveAction.pending || imagePending;
  const blocker = useBlocker(() => busyRef.current);
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);
  useBeforeUnload(event => {
    if (busyRef.current) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  const [form, setForm] = useState<UpdateProfileInput>({
    name: user?.name ?? '',
    username: user?.username ?? '',
    bio: user?.bio ?? '',
    location: user?.location ?? '',
  });
  const mutation = useUpdateProfile(setUser);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busyRef.current || avatar.isRunning() || cover.isRunning() || saveAction.isRunning())
      return;
    busyRef.current = true;
    const scope = captureSocialScope(client);
    let updatedId = '';
    const saved = await saveAction.run(async () => {
      if (!form.name.trim())
        throw { status: 400, message: 'Enter your name before saving your profile.' };
      const [avatarValue, coverValue] = await Promise.all([
        prepareImageValue(avatar.selection, 'AVATAR'),
        prepareImageValue(cover.selection, 'COVER'),
      ]);
      assertCurrentSocialScope(client, scope);
      const updated = await mutation.mutateAsync({
        ...form,
        avatar: avatarValue,
        cover: coverValue,
      });
      updatedId = updated.id;
    }, 'Could not save your profile. Your changes are still here. Please try again.');
    busyRef.current = false;
    if (saved && isCurrentSocialScope(client, scope)) navigate(`/profile/${updatedId}`);
  };
  const selectImage = async (file: File | undefined, field: 'avatar' | 'cover') => {
    if (
      !file ||
      busyRef.current ||
      avatar.isRunning() ||
      cover.isRunning() ||
      saveAction.isRunning()
    )
      return;
    busyRef.current = true;
    saveAction.clearError();
    try {
      await (field === 'avatar' ? avatar : cover).select(file);
    } finally {
      busyRef.current = false;
    }
  };
  const removeImage = (field: 'avatar' | 'cover') => {
    if (busyRef.current || avatar.isRunning() || cover.isRunning() || saveAction.isRunning())
      return;
    saveAction.clearError();
    (field === 'avatar' ? avatar : cover).remove();
  };
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title="Edit profile"
        description="Keep your profile current so people know what you’re up to."
      />
      <Card className="overflow-hidden">
        <div className="relative h-40 bg-gradient-to-br from-violet-500 to-fuchsia-500">
          {cover.previewUrl && (
            <ImageWithFallback
              src={cover.previewUrl}
              alt="Cover preview"
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute right-3 top-3 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              aria-describedby="cover-image-requirements"
              onClick={() => coverInput.current?.click()}
            >
              <Camera className="size-4" />
              Change cover
            </Button>
            {cover.previewUrl && (
              <Button
                type="button"
                variant="danger"
                disabled={busy}
                onClick={() => removeImage('cover')}
              >
                <Trash2 className="size-4" />
                Remove cover
              </Button>
            )}
          </div>
          <input
            ref={coverInput}
            type="file"
            accept={IMAGE_ACCEPT}
            aria-label="Choose cover image"
            disabled={busy}
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void selectImage(file, 'cover');
            }}
          />
        </div>
        <form onSubmit={submit} className="p-5 sm:p-7">
          <div className="-mt-20 mb-6">
            <div className="relative w-fit">
              <Avatar src={avatar.previewUrl} name={form.name || 'User'} size="xl" />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                aria-describedby="avatar-image-requirements"
                onClick={() => avatarInput.current?.click()}
              >
                <Camera className="size-4" />
                Change avatar
              </Button>
              {avatar.previewUrl && (
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy}
                  onClick={() => removeImage('avatar')}
                >
                  <Trash2 className="size-4" />
                  Remove avatar
                </Button>
              )}
            </div>
            <input
              ref={avatarInput}
              type="file"
              accept={IMAGE_ACCEPT}
              aria-label="Choose avatar image"
              disabled={busy}
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void selectImage(file, 'avatar');
              }}
            />
            <p id="avatar-image-requirements" className="mt-2 text-xs text-slate-500">
              {IMAGE_REQUIREMENTS}
            </p>
            {avatar.selection.kind === 'local' && (
              <p className="mt-1 break-all text-xs text-slate-500">
                {avatar.selection.file.name} · {formatImageSize(avatar.selection.file.size)}
              </p>
            )}
            {avatar.selection.kind === 'removed' && (
              <p className="mt-1 text-xs text-slate-500">Avatar will be removed when you save.</p>
            )}
            {avatar.pending && (
              <p role="status" className="mt-2 text-sm text-slate-500">
                Checking avatar…
              </p>
            )}
            {avatar.error && <ErrorNotice className="mt-3" message={avatar.error} />}
          </div>
          <div className="mb-6">
            <p className="text-sm font-semibold text-slate-700">Cover photo</p>
            <p id="cover-image-requirements" className="mt-1 text-xs text-slate-500">
              {IMAGE_REQUIREMENTS}
            </p>
            {cover.selection.kind === 'local' && (
              <p className="mt-1 break-all text-xs text-slate-500">
                {cover.selection.file.name} · {formatImageSize(cover.selection.file.size)}
              </p>
            )}
            {cover.selection.kind === 'removed' && (
              <p className="mt-1 text-xs text-slate-500">Cover will be removed when you save.</p>
            )}
            {cover.pending && (
              <p role="status" className="mt-2 text-sm text-slate-500">
                Checking cover…
              </p>
            )}
            {cover.error && <ErrorNotice className="mt-3" message={cover.error} />}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700">
              Name
              <Input
                className="mt-1.5"
                disabled={busy}
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Username
              <Input
                className="mt-1.5"
                disabled={busy}
                value={form.username}
                aria-label="Username"
                readOnly={!API_CONFIG.useMock}
                onChange={e => setForm({ ...form, username: e.target.value })}
                required
              />
              {!API_CONFIG.useMock && (
                <p className="mt-1 text-xs font-normal text-slate-500">
                  Your username cannot be changed.
                </p>
              )}
            </label>
            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
              Bio
              <textarea
                className="mt-1.5 min-h-28 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100"
                value={form.bio}
                disabled={busy}
                onChange={e => setForm({ ...form, bio: e.target.value })}
              />
            </label>
            {API_CONFIG.useMock && (
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Location
                <Input
                  className="mt-1.5"
                  disabled={busy}
                  value={form.location}
                  onChange={e => setForm({ ...form, location: e.target.value })}
                />
              </label>
            )}
          </div>
          {saveAction.error && <ErrorNotice className="mt-4" message={saveAction.error} />}
          <div className="mt-7 flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" disabled={imagePending} loading={saveAction.pending}>
              {saveAction.pending ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
