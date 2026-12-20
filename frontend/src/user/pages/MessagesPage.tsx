import { MessageCircle, Plus, Search, Send, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Avatar, Button, EmptyState, Input, LoadingState, PageHeader } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  useConversations,
  useMarkConversationRead,
  useSearchUsers,
  useSendMessage,
  useStartConversation,
} from '../hooks/useSocialQueries';

export function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading } = useConversations();
  const [activeId, setActiveId] = useState(() => searchParams.get('conversationId') ?? '');
  const [text, setText] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const searchResults = useSearchUsers(userQuery);
  const startConversation = useStartConversation();
  const markRead = useMarkConversationRead();
  const send = useSendMessage();

  useEffect(() => {
    const paramId = searchParams.get('conversationId');
    if (paramId && paramId !== activeId) {
      setActiveId(paramId);
    } else if (!activeId && data?.[0]) {
      setActiveId(data[0].id);
    }
  }, [data, activeId, searchParams]);

  const active = data?.find(item => item.id === activeId);

  useEffect(() => {
    if (active && active.unreadCount > 0 && !markRead.isPending) {
      markRead.mutate(active.id);
    }
  }, [active?.id, active?.unreadCount]);

  const handleStartChat = async (recipientId: string) => {
    const conversation = await startConversation.mutateAsync(recipientId);
    setShowNewChat(false);
    setUserQuery('');
    setActiveId(conversation.id);
    setSearchParams({ conversationId: conversation.id }, { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !active) return;
    await send.mutateAsync({ conversationId: active.id, content: text.trim() });
    setText('');
  };

  if (isLoading) return <LoadingState label="Loading conversations…" />;

  return (
    <div className="pb-20 lg:pb-0">
      <PageHeader
        title="Messages"
        description="Stay close to your circle."
        action={
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowNewChat(current => !current)}
          >
            {showNewChat ? <X className="size-4" /> : <Plus className="size-4" />}
            {showNewChat ? 'Close' : 'New chat'}
          </Button>
        }
      />

      {showNewChat && (
        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-3 size-4 text-slate-400" />
            <Input
              autoFocus
              value={userQuery}
              onChange={e => setUserQuery(e.target.value)}
              placeholder="Search people by name or username to start chatting…"
              className="pl-10"
            />
          </div>
          {searchResults.isLoading && <p className="text-xs text-slate-500">Searching…</p>}
          {userQuery.trim() && !searchResults.isLoading && (
            <div className="max-h-60 space-y-1.5 overflow-y-auto">
              {searchResults.data
                ?.filter(u => u.id !== user?.id)
                .map(candidate => (
                  <button
                    key={candidate.id}
                    type="button"
                    disabled={startConversation.isPending}
                    onClick={() => void handleStartChat(candidate.id)}
                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-violet-50"
                  >
                    <Avatar src={candidate.avatar} name={candidate.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm text-slate-900">
                        {candidate.name}
                      </strong>
                      <span className="block truncate text-xs text-slate-500">
                        @{candidate.username}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-violet-600">Message</span>
                  </button>
                ))}
              {searchResults.data?.filter(u => u.id !== user?.id).length === 0 && (
                <p className="py-2 text-center text-xs text-slate-500">No users found.</p>
              )}
            </div>
          )}
        </div>
      )}

      {!data?.length ? (
        <EmptyState
          icon={<MessageCircle />}
          title="No messages yet"
          description="Start a conversation with someone from your network."
          action={
            <Button type="button" onClick={() => setShowNewChat(true)}>
              <Plus className="size-4" />
              Start a conversation
            </Button>
          }
        />
      ) : (
        <div className="grid h-[min(620px,calc(100dvh-13rem))] min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[280px_minmax(0,1fr)]">
        <aside className={`${active ? 'hidden md:block' : ''} min-h-0 overflow-y-auto border-r border-slate-200`}>
          <div className="border-b border-slate-100 p-4 text-xs font-bold uppercase tracking-wider text-slate-400">
            Conversations
          </div>
          {data.map(conversation => (
            <button
              key={conversation.id}
              onClick={() => setActiveId(conversation.id)}
              className={`flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50 ${activeId === conversation.id ? 'bg-violet-50' : ''}`}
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
          <section className="flex min-h-0 min-w-0 flex-col">
            <header className="flex items-center gap-3 border-b border-slate-200 p-4">
              <button
                className="mr-1 text-sm text-violet-600 md:hidden"
                onClick={() => setActiveId('')}
              >
                Back
              </button>
              <Avatar src={active.participant.avatar} name={active.participant.name} />
              <div className="min-w-0">
                <strong className="block truncate text-sm">{active.participant.name}</strong>
                <p className="truncate text-xs text-slate-500">@{active.participant.username}</p>
              </div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
              <div className="mt-auto" />
              {active.messages.map(message => {
                const mine = message.senderId === user?.id;
                return (
                  <div
                    key={message.id}
                    className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-5 ${mine ? 'rounded-br-md bg-violet-600 text-white' : 'rounded-bl-md bg-white text-slate-700 shadow-sm'}`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.content}</p>
                      <span
                        className={`mt-1 block text-[10px] ${mine ? 'text-violet-200' : 'text-slate-400'}`}
                      >
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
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
                onChange={e => setText(e.target.value)}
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
      )}
    </div>
  );
}
