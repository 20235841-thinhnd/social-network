import { ImagePlus, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { usePostActions } from '../hooks/useSocialQueries';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useImageSelection } from '../hooks/useImageSelection';
import { IMAGE_ACCEPT, IMAGE_REQUIREMENTS } from '../constants/images';
import { formatImageSize, preparePostImage } from '../services/media/images';
import { Avatar, Button, Card, ErrorNotice } from './ui';
import { PostPrivacySelect } from './PostPrivacyControl';
import { ImageWithFallback } from './ImageWithFallback';
import type { PostPrivacy } from '../types';
import { POST_CONTENT_LIMIT } from '../constants/content';
import {
  assertCurrentSocialScope,
  captureSocialScope,
  isCurrentSocialScope,
} from '../hooks/socialCache';

export function PostComposer() {
  const { user } = useAuth();
  const client = useQueryClient();
  const { create } = usePostActions();
  const [content, setContent] = useState('');
  const [privacy, setPrivacy] = useState<PostPrivacy>('PUBLIC');
  const image = useImageSelection();
  const submitAction = useAsyncAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = submitAction.pending || image.pending;
  const selectedFile = 'file' in image.selection ? image.selection.file : undefined;
  if (!user) return null;

  const submit = async () => {
    if (image.isRunning() || (!content.trim() && !image.previewUrl)) return;
    image.clearError();
    const scope = captureSocialScope(client);
    const saved = await submitAction.run(async () => {
      const attachment = await preparePostImage(image.selection);
      assertCurrentSocialScope(client, scope);
      await create.mutateAsync({
        content: content.trim(),
        ...(privacy === 'PUBLIC' ? {} : { privacy }),
        ...attachment,
      });
    }, 'Could not publish your post. Your draft is still here. Please try again.');
    if (saved && isCurrentSocialScope(client, scope)) {
      setContent('');
      image.reset();
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex gap-3">
        <Avatar src={user.avatar} name={user.name} />
        <textarea
          value={content}
          maxLength={POST_CONTENT_LIMIT}
          aria-label="Post content"
          onChange={e => setContent(e.target.value)}
          rows={3}
          disabled={busy}
          placeholder={`What's happening, ${user.name.split(' ')[0]}?`}
          className="min-h-20 flex-1 resize-none rounded-xl bg-slate-50 p-3 text-sm outline-none ring-violet-100 placeholder:text-slate-400 focus:ring-4"
        />
      </div>
      <div className="mt-3">
        <PostPrivacySelect value={privacy} onChange={setPrivacy} disabled={busy} />
      </div>
      {image.previewUrl && (
        <div className="mt-3">
          <div className="relative overflow-hidden rounded-xl">
            <ImageWithFallback
              src={image.previewUrl}
              alt="Post upload preview"
              className="max-h-72 w-full object-cover"
            />
            <div className="absolute right-2 top-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-slate-950/70 px-3 text-xs font-semibold text-white disabled:opacity-60"
              >
                <ImagePlus className="size-4" />
                Change image
              </button>
              <button
                type="button"
                onClick={() => image.remove()}
                aria-label="Remove image"
                disabled={busy}
                className="grid size-8 place-items-center rounded-full bg-slate-950/70 text-white disabled:opacity-60"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
          {selectedFile && (
            <p className="mt-2 flex min-w-0 items-center gap-2 text-xs text-slate-500">
              <span className="min-w-0 truncate">{selectedFile.name}</span>
              <span className="shrink-0">{formatImageSize(selectedFile.size)}</span>
            </p>
          )}
        </div>
      )}
      {image.pending && (
        <p role="status" className="mt-2 text-xs text-slate-500">
          Preparing image…
        </p>
      )}
      <ErrorNotice message={image.error} className="mt-2" />
      <ErrorNotice message={submitAction.error} className="mt-2" />
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_ACCEPT}
          disabled={busy}
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file || submitAction.isRunning()) return;
            submitAction.clearError();
            void image.select(file);
          }}
        />
        <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          <ImagePlus className="size-4 text-emerald-600" />
          Photo
        </Button>
        <Button
          onClick={submit}
          loading={submitAction.pending}
          disabled={busy || (!content.trim() && !image.previewUrl)}
        >
          <Send className="size-4" />
          Post
        </Button>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-500">{IMAGE_REQUIREMENTS}</p>
    </Card>
  );
}
