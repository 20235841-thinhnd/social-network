import { Camera, MapPin, Pencil, UserRoundCheck, UsersRound } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from "../components/ui";
import { PostCard } from "../components/PostCard";
import { useAuth } from "../hooks/useAuth";
import {
  useConnections,
  useFollow,
  useUpdateProfile,
  useUser,
  useUserPosts,
} from "../hooks/useSocialQueries";
import type { UpdateProfileInput } from "../types";

const fileToData = (file: File) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });

export function ProfilePage() {
  const { user: me } = useAuth();
  const id = useParams().id ?? me?.id ?? "";
  const profile = useUser(id);
  const posts = useUserPosts(id);
  const follow = useFollow();
  const [list, setList] = useState<"followers" | "following" | null>(null);
  const connections = useConnections(id, list ?? "followers");
  if (profile.isLoading) return <LoadingState label="Loading profile…" />;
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
  return (
    <div className="pb-20 lg:pb-0">
      <Card className="overflow-hidden">
        <div className="h-44 bg-gradient-to-br from-violet-500 to-fuchsia-500 sm:h-60">
          {user.cover && (
            <img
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
              <Button
                loading={follow.isPending}
                onClick={() => follow.mutate(user.id)}
                variant={user.isFollowing ? "secondary" : "primary"}
              >
                {user.isFollowing ? (
                  <UserRoundCheck className="size-4" />
                ) : (
                  <UsersRound className="size-4" />
                )}
                {user.isFollowing ? "Following" : "Follow"}
              </Button>
            )}
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">{user.name}</h1>
          <p className="text-sm text-slate-500">@{user.username}</p>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-700">
            {user.bio || "No bio yet."}
          </p>
          {user.location && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="size-4" />
              {user.location}
            </p>
          )}
          <div className="mt-5 flex gap-6">
            <button onClick={() => setList("followers")} className="text-sm text-slate-500">
              <strong className="text-slate-900">{user.followersCount.toLocaleString()}</strong>{" "}
              followers
            </button>
            <button onClick={() => setList("following")} className="text-sm text-slate-500">
              <strong className="text-slate-900">{user.followingCount.toLocaleString()}</strong>{" "}
              following
            </button>
          </div>
        </div>
      </Card>
      <h2 className="mb-4 mt-7 text-lg font-bold text-slate-900">Posts</h2>
      {posts.isLoading ? (
        <LoadingState />
      ) : posts.data?.length ? (
        <div className="space-y-5">
          {posts.data.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Pencil />}
          title="No posts yet"
          description="When this person shares something, it will appear here."
        />
      )}
      <Modal
        open={Boolean(list)}
        onClose={() => setList(null)}
        title={list === "followers" ? "Followers" : "Following"}
      >
        {connections.isLoading ? (
          <LoadingState />
        ) : (
          <div className="space-y-2">
            {connections.data?.map((person) => (
              <Link
                onClick={() => setList(null)}
                key={person.id}
                to={`/profile/${person.id}`}
                className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50"
              >
                <Avatar src={person.avatar} name={person.name} />
                <div>
                  <p className="text-sm font-bold">{person.name}</p>
                  <p className="text-xs text-slate-500">@{person.username}</p>
                </div>
              </Link>
            ))}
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
  const navigate = useNavigate();
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<UpdateProfileInput>({
    name: user?.name ?? "",
    username: user?.username ?? "",
    bio: user?.bio ?? "",
    location: user?.location ?? "",
    avatar: user?.avatar,
    cover: user?.cover,
  });
  const mutation = useUpdateProfile((updated) => {
    setUser(updated);
    navigate(`/profile/${updated.id}`);
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title="Edit profile"
        description="Keep your profile current so people know what you’re up to."
      />
      <Card className="overflow-hidden">
        <div className="group relative h-40 bg-gradient-to-br from-violet-500 to-fuchsia-500">
          {form.cover && (
            <img src={form.cover} alt="Cover preview" className="h-full w-full object-cover" />
          )}
          <button
            onClick={() => coverInput.current?.click()}
            className="absolute inset-0 grid place-items-center bg-slate-950/30 text-sm font-bold text-white opacity-0 transition group-hover:opacity-100"
          >
            <span className="flex items-center gap-2">
              <Camera className="size-5" />
              Change cover
            </span>
          </button>
          <input
            ref={coverInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setForm({ ...form, cover: await fileToData(file) });
            }}
          />
        </div>
        <form onSubmit={submit} className="p-5 sm:p-7">
          <div className="-mt-20 mb-8 flex items-end">
            <div className="relative">
              <Avatar src={form.avatar} name={form.name || "User"} size="xl" />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                className="absolute bottom-0 right-0 grid size-9 place-items-center rounded-full bg-violet-600 text-white ring-4 ring-white"
              >
                <Camera className="size-4" />
              </button>
              <input
                ref={avatarInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setForm({ ...form, avatar: await fileToData(file) });
                }}
              />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700">
              Name
              <Input
                className="mt-1.5"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Username
              <Input
                className="mt-1.5"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </label>
            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
              Bio
              <textarea
                className="mt-1.5 min-h-28 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </label>
            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
              Location
              <Input
                className="mt-1.5"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </label>
          </div>
          <div className="mt-7 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Save profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
