import { Globe2, LockKeyhole, UsersRound } from 'lucide-react';
import { useId } from 'react';
import type { PostPrivacy } from '../types';

const audiences = {
  PUBLIC: { label: 'Public', description: 'Anyone can see this post.', icon: Globe2 },
  FRIENDS: {
    label: 'Friends',
    description: 'Only people who follow you and whom you follow back.',
    icon: UsersRound,
  },
  PRIVATE: { label: 'Private', description: 'Only you can see this post.', icon: LockKeyhole },
};

export function PostPrivacyBadge({ privacy = 'PUBLIC' }: { privacy?: PostPrivacy }) {
  const audience = audiences[privacy] ?? audiences.PUBLIC;
  const Icon = audience.icon;
  return (
    <span className="inline-flex items-center gap-1" title={audience.description}>
      <Icon className="size-3" aria-hidden="true" />
      {audience.label}
    </span>
  );
}

export function PostPrivacySelect({
  value,
  onChange,
  disabled = false,
}: {
  value: PostPrivacy;
  onChange: (privacy: PostPrivacy) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-600">
        Who can see this post?
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-describedby={`${id}-description`}
        onChange={event => onChange(event.target.value as PostPrivacy)}
        className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-60 sm:w-44"
      >
        {Object.entries(audiences).map(([key, audience]) => (
          <option key={key} value={key}>
            {audience.label}
          </option>
        ))}
      </select>
      <p id={`${id}-description`} className="mt-1 text-xs leading-5 text-slate-500">
        {audiences[value].description}
      </p>
    </div>
  );
}
