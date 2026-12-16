import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { createAppSocket } from '@/lib/socket';
import { cn, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useListChatMessagesQuery,
  useSendChatMessageMutation,
  type ChatMessageItem,
} from '@/store/api';
import { useAppSelector } from '@/store/hooks';

interface RequestChatSheetProps {
  responseId: number | null;
  title?: string;
  onClose: () => void;
}

const QUICK_ACTIONS = [
  { key: 'on_my_way', label: 'On my way' },
  { key: 'arrived_at_hospital', label: 'At hospital' },
  { key: 'need_directions', label: 'Need directions' },
  { key: 'running_late', label: 'Running late' },
] as const;

/**
 * Participant-only masked chat drawer. Loads persisted messages via REST and
 * streams live updates over Socket.io when an access token is available.
 */
export function RequestChatSheet({ responseId, title, onClose }: RequestChatSheetProps) {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const { data, isLoading, refetch } = useListChatMessagesQuery(responseId ?? 0, {
    skip: !responseId,
  });
  const [sendMessage, { isLoading: sending }] = useSendChatMessageMutation();

  const [liveMessages, setLiveMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const archived = data?.data.archived ?? false;

  useEffect(() => {
    setLiveMessages(data?.data.items ?? []);
  }, [data]);

  useEffect(() => {
    if (!responseId || !accessToken) return;
    const socket = createAppSocket(accessToken);

    socket.on('connect', () => {
      socket.emit('chat:join', responseId);
    });

    socket.on('chat:message', (incoming: ChatMessageItem) => {
      if (incoming.responseId !== responseId) return;
      setLiveMessages((prev) =>
        prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [responseId, accessToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveMessages.length]);

  async function handleSendText(e: FormEvent) {
    e.preventDefault();
    if (!responseId || !draft.trim()) return;
    try {
      await sendMessage({ responseId, type: 'text', body: draft.trim() }).unwrap();
      setDraft('');
      void refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to send message'));
    }
  }

  async function handleQuickAction(action: (typeof QUICK_ACTIONS)[number]['key']) {
    if (!responseId) return;
    try {
      await sendMessage({ responseId, type: 'quick_action', quickAction: action }).unwrap();
      void refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to send quick update'));
    }
  }

  return (
    <Sheet open={Boolean(responseId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex flex-col">
        <SheetHeader>
          <SheetTitle>{title ?? 'Request Coordination Chat'}</SheetTitle>
          <SheetDescription>
            Private masked chat restricted to the requester and accepted donor.
          </SheetDescription>
        </SheetHeader>

        {archived ? (
          <Alert variant="warning" className="mb-3">
            This chat has been archived because the blood request is closed.
          </Alert>
        ) : null}

        <div className="flex-1 space-y-3 overflow-y-auto rounded-md border border-border bg-muted/20 p-3">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-3/4" />
              <Skeleton className="ml-auto h-12 w-2/3" />
            </div>
          ) : liveMessages.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No messages yet. Send a quick update or message below.
            </p>
          ) : (
            liveMessages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'max-w-[82%] rounded-lg px-3 py-2 text-sm',
                  msg.isOwnMessage
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'bg-card border border-border text-foreground',
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[11px] opacity-80">
                  <span className="font-medium">{msg.senderLabel}</span>
                  <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                    {msg.senderRole}
                  </Badge>
                </div>
                <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                <p className="mt-1 text-[10px] opacity-70">{formatDateTime(msg.createdAt)}</p>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {!archived ? (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACTIONS.map((qa) => (
                <Button
                  key={qa.key}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={sending}
                  onClick={() => void handleQuickAction(qa.key)}
                >
                  {qa.label}
                </Button>
              ))}
            </div>

            <form onSubmit={handleSendText} className="flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                disabled={sending}
              />
              <Button type="submit" size="icon" disabled={sending || !draft.trim()} aria-label="Send">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
