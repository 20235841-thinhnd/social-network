import { ArrowLeft, Eye } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { Post, PostPrivacy } from '../types';
import { Avatar, Button, Modal } from './ui';
import { PostPrivacyBadge, PostPrivacySelect } from './PostPrivacyControl';
import { PostPreview } from './PostPreview';

export function SharePostDialog({ post, onClose }: { post: Post; onClose: () => void }) {
  const { user } = useAuth();
  const captionId = useId();
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<PostPrivacy>('PUBLIC');
  const [preview, setPreview] = useState(false);
  const previewRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (preview) previewRef.current?.focus({ preventScroll: true });
  }, [preview]);

  if (!user) return null;

  return (
    <Modal open onClose={onClose} title={preview ? 'Share preview' : 'Share post'}>
      <div className="mb-4 flex items-center gap-3">
        <Avatar src={user.avatar} name={user.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
          <div className="mt-1 text-xs text-slate-500">
            {preview ? <PostPrivacyBadge privacy={privacy} /> : 'Share with your circle'}
          </div>
        </div>
      </div>
      {preview ? (
        <div>
          <p ref={previewRef} tabIndex={-1} className="mb-4 text-sm text-slate-500 outline-none">
            This is how your shared post will look.
          </p>
          {caption.trim() && (
            <p className="mb-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">
              {caption.trim()}
            </p>
          )}
        </div>
      ) : (
        <form
          id={`${captionId}-form`}
          onSubmit={event => {
            event.preventDefault();
            setPreview(true);
          }}
          className="mb-4 space-y-4"
        >
          <div>
            <label htmlFor={captionId} className="text-sm font-semibold text-slate-700">
              Add your thoughts <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id={captionId}
              autoFocus
              value={caption}
              onChange={event => setCaption(event.target.value)}
              placeholder="What would you like to say about this post?"
              rows={3}
              maxLength={5000}
              aria-describedby={`${captionId}-count`}
              className="mt-2 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100"
            />
            <p id={`${captionId}-count`} className="mt-1 text-right text-xs text-slate-400">
              {caption.length.toLocaleString()} / 5,000
            </p>
          </div>
          <PostPrivacySelect value={privacy} onChange={setPrivacy} />
        </form>
      )}
      <PostPreview post={post} />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {preview ? (
          <>
            <Button type="button" variant="ghost" onClick={() => setPreview(false)}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button type="button" onClick={onClose}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form={`${captionId}-form`}>
              <Eye className="size-4" />
              Preview share
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
