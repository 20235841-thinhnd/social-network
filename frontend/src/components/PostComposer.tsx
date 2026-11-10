import { ImagePlus, Send, X } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { usePostActions } from "../hooks/useSocialQueries";
import { asApiError } from "../services/api/apiClient";
import { Avatar, Button, Card } from "./ui";

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export function PostComposer() {
  const { user } = useAuth();
  const { create } = usePostActions();
  const [content, setContent] = useState("");
  const [image, setImage] = useState<string>();
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  if (!user) return null;

  const submit = async () => {
    if (!content.trim() && !image) return;
    try {
      await create.mutateAsync({ content: content.trim(), image });
      setContent("");
      setImage(undefined);
      setError("");
    } catch (err) {
      setError(asApiError(err).message);
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex gap-3">
        <Avatar src={user.avatar} name={user.name} />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          placeholder={`What's happening, ${user.name.split(" ")[0]}?`}
          className="min-h-20 flex-1 resize-none rounded-xl bg-slate-50 p-3 text-sm outline-none ring-violet-100 placeholder:text-slate-400 focus:ring-4"
        />
      </div>
      {image && (
        <div className="relative mt-3 overflow-hidden rounded-xl">
          <img src={image} alt="Post upload preview" className="max-h-72 w-full object-cover" />
          <button
            onClick={() => setImage(undefined)}
            className="absolute right-2 top-2 rounded-full bg-slate-950/70 p-1.5 text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) setImage(await readFile(file));
          }}
        />
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="size-4 text-emerald-600" />
          Photo
        </Button>
        <Button onClick={submit} loading={create.isPending} disabled={!content.trim() && !image}>
          <Send className="size-4" />
          Post
        </Button>
      </div>
    </Card>
  );
}
