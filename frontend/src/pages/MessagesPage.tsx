import { MessageCircle, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Avatar, EmptyState, LoadingState, PageHeader } from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { useConversations, useSendMessage } from "../hooks/useSocialQueries";

export function MessagesPage() {
  const { user } = useAuth();
  const { data, isLoading } = useConversations();
  const [activeId, setActiveId] = useState("");
  const [text, setText] = useState("");
  const send = useSendMessage();
  useEffect(() => {
    if (!activeId && data?.[0]) setActiveId(data[0].id);
  }, [data, activeId]);
  const active = data?.find((item) => item.id === activeId);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !active) return;
    await send.mutateAsync({ conversationId: active.id, content: text.trim() });
    setText("");
  };
  if (isLoading) return <LoadingState label="Loading conversations…" />;
  if (!data?.length)
    return (
      <EmptyState
        icon={<MessageCircle />}
        title="No messages yet"
        description="When you start a conversation, it will appear here."
      />
    );
  return (
    <div className="pb-20 lg:pb-0">
      <PageHeader title="Messages" description="Stay close to your circle." />
      <div className="grid min-h-[620px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[280px_1fr]">
        <aside className={`${active ? "hidden md:block" : ""} border-r border-slate-200`}>
          <div className="border-b border-slate-100 p-4 text-xs font-bold uppercase tracking-wider text-slate-400">
            Conversations
          </div>
          {data.map((conversation) => (
            <button
              key={conversation.id}
              onClick={() => setActiveId(conversation.id)}
              className={`flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50 ${activeId === conversation.id ? "bg-violet-50" : ""}`}
            >
              <Avatar src={conversation.participant.avatar} name={conversation.participant.name} />
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm">{conversation.participant.name}</strong>
                <span className="block truncate text-xs text-slate-500">
                  {conversation.messages.at(-1)?.content}
                </span>
              </span>
              {conversation.unreadCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-violet-600 text-[10px] text-white">
                  {conversation.unreadCount}
                </span>
              )}
            </button>
          ))}
        </aside>
        {active ? (
          <section className="flex min-w-0 flex-col">
            <header className="flex items-center gap-3 border-b border-slate-200 p-4">
              <button
                className="mr-1 text-sm text-violet-600 md:hidden"
                onClick={() => setActiveId("")}
              >
                Back
              </button>
              <Avatar src={active.participant.avatar} name={active.participant.name} />
              <div>
                <strong className="text-sm">{active.participant.name}</strong>
                <p className="text-xs text-emerald-600">Active recently</p>
              </div>
            </header>
            <div className="flex flex-1 flex-col justify-end gap-3 overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
              {active.messages.map((message) => {
                const mine = message.senderId === user?.id;
                return (
                  <div
                    key={message.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-5 ${mine ? "rounded-br-md bg-violet-600 text-white" : "rounded-bl-md bg-white text-slate-700 shadow-sm"}`}
                    >
                      <p>{message.content}</p>
                      <span
                        className={`mt-1 block text-[10px] ${mine ? "text-violet-200" : "text-slate-400"}`}
                      >
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t border-slate-200 p-4">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message…"
                className="min-w-0 flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-200"
              />
              <button
                aria-label="Send message"
                disabled={!text.trim() || send.isPending}
                className="grid size-11 place-items-center rounded-xl bg-violet-600 text-white disabled:opacity-50"
              >
                <Send className="size-4" />
              </button>
            </form>
          </section>
        ) : (
          <div className="hidden place-items-center md:grid">
            <p className="text-sm text-slate-500">Choose a conversation</p>
          </div>
        )}
      </div>
    </div>
  );
}
