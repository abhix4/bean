import { PageLoader } from '../../ui/PageLoader';
import { ConversationMessage } from './ConversationMessage';
import type { Message } from './types';
import { displayAssistantText } from './presentation';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, validateUIMessages } from 'ai';
import {
  Plus,
  ArrowUp,
  ArrowUpRight,
  ArrowDown,
  Square,
  Droplet,
  Activity,
  CalendarDays,
  RotateCcw,
} from 'lucide-react';
import { authHeaders, geminiConsentStorageKey } from '../../auth/firebase';
import { data as json } from '../../api';

function ThinkingIndicator() {
  return (
    <div className="bean-chat-thinking" role="status" aria-label="Bean is thinking">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <line
            key={index}
            x1="12"
            y1="3"
            x2="12"
            y2="8"
            transform={`rotate(${index * 45} 12 12)`}
          />
        ))}
      </svg>
      <span aria-hidden="true">Thinking…</span>
    </div>
  );
}

export function Conversation({
  id,
  timezone,
  onBusy,
  onFinish,
}: {
  id: string;
  timezone: string;
  onBusy: (busy: boolean) => void;
  onFinish: () => void;
}) {
  const consentKey = geminiConsentStorageKey();
  const [input, setInput] = useState(''),
    [consent, setConsent] = useState(() => {
      try {
        return localStorage.getItem(consentKey) === 'true';
      } catch {
        return false;
      }
    }),
    [loaded, setLoaded] = useState(false),
    [loadError, setLoadError] = useState(''),
    [notice, setNotice] = useState(''),
    [hasOlder, setHasOlder] = useState(false),
    [olderPage, setOlderPage] = useState(2),
    [olderLoading, setOlderLoading] = useState(false),
    [awayFromBottom, setAwayFromBottom] = useState(false),
    [copied, setCopied] = useState<string | null>(null);
  const consentRef = useRef(consent),
    requestRef = useRef<string | null>(null),
    feed = useRef<HTMLDivElement>(null),
    composer = useRef<HTMLTextAreaElement>(null),
    composerOptions = useRef<HTMLDetailsElement>(null),
    followLatest = useRef(true);
  useEffect(() => {
    const syncConsent = (event: StorageEvent) => {
      if (event.key !== consentKey && event.key !== null) return;
      try {
        if (event.storageArea !== window.localStorage) return;
      } catch {
        consentRef.current = false;
        setConsent(false);
        return;
      }
      const allowed = event.newValue === 'true';
      consentRef.current = allowed;
      setConsent(allowed);
    };
    window.addEventListener('storage', syncConsent);
    return () => window.removeEventListener('storage', syncConsent);
  }, [consentKey]);
  const transport = useMemo(
    () =>
      new DefaultChatTransport<Message>({
        api: '/api/chat',
        headers: authHeaders,
        fetch: async (url, init) => {
          const response = await fetch(url, init);
          if (response.ok) return response;
          const body = (await response.json().catch(() => null)) as {
            error?: { message: string };
          } | null;
          return new Response(body?.error?.message || 'The companion could not finish', {
            status: response.status,
          });
        },
        prepareSendMessagesRequest: ({ messages }) => {
          const user = [...messages].reverse().find((m) => m.role === 'user');
          if (!user) throw Error('Enter a message first');
          if (!consentRef.current)
            throw Error('Please allow sharing with Gemini before sending.');
          const requestId = user.metadata?.requestId ?? user.id;
          requestRef.current = requestId;
          return {
            body: {
              conversationId: id,
              requestId,
              text: user.parts
                .filter((p) => p.type === 'text')
                .map((p) => p.text)
                .join('\n'),
              consent: true,
            },
          };
        },
      }),
    [id],
  );
  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
  } = useChat<Message>({
    id,
    experimental_throttle: 30,
    transport,
    generateId: () => crypto.randomUUID(),
    onFinish: () => {
      requestRef.current = null;
      onFinish();
    },
  });
  const busy = status === 'submitted' || status === 'streaming';
  const lastAssistantId = [...messages]
    .reverse()
    .find((message) => message.role === 'assistant')?.id;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    const el = composer.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 144) + 'px';
    }
  }, [input]);
  const retry = () => {
    clearError();
    setNotice('');
    followLatest.current = true;
    void regenerate();
  };

  useEffect(() => {
    onBusy(busy);
  }, [busy, onBusy]);
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch('/api/conversations/' + id + '?limit=100', {
          headers: await authHeaders(),
          signal: controller.signal,
        });
        if (response.status === 404) return;
        if (!response.ok) throw Error('Unable to load conversation history.');
        const body = (await response.json()) as {
          data: Message[];
          meta: { hasMore: boolean };
        };
        const history = await validateUIMessages<Message>({ messages: body.data });
        if (alive) {
          setMessages(history);
          setHasOlder(body.meta?.hasMore ?? false);
        }
      } catch {
        if (alive)
          setLoadError(
            'This conversation could not be loaded. Try reloading or start a new conversation using the button above.',
          );
      } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => {
      alive = false;
      controller.abort();
    };
  }, [id, setMessages]);
  useEffect(() => {
    if (followLatest.current && feed.current)
      feed.current.scrollTop = feed.current.scrollHeight;
  }, [messages, status]);
  useEffect(
    () => () => {
      void stop();
      const pendingRequest = requestRef.current;
      if (pendingRequest)
        void authHeaders()
          .then((headers) =>
            fetch('/api/chat/' + pendingRequest + '/stop', {
              method: 'POST',
              headers,
            }),
          )
          .catch(() => {});
      onBusy(false);
    },
    [stop, onBusy],
  );
  async function loadOlder() {
    setOlderLoading(true);
    try {
      const response = await fetch(
        `/api/conversations/${id}?limit=100&page=${olderPage}`,
        { headers: await authHeaders() },
      );
      if (!response.ok) throw Error('Unable to load older messages. Please retry.');
      const body = (await response.json()) as {
        data: Message[];
        meta: { hasMore: boolean };
      };
      const history = await validateUIMessages<Message>({ messages: body.data });
      setMessages((current) => {
        const seen = new Set<string>();
        return [...history, ...current].filter((m) => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });
      });
      setHasOlder(body.meta.hasMore);
      setOlderPage((p) => p + 1);
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setOlderLoading(false);
    }
  }
  async function send(text = input) {
    if (!text.trim() || busy || !loaded) return;
    if (!consent) {
      setNotice('Allow Gemini to process this chat and relevant records before sending.');
      return;
    }
    composerOptions.current?.removeAttribute('open');
    followLatest.current = true;
    setAwayFromBottom(false);
    setInput('');
    setNotice('');
    clearError();
    await sendMessage({ text });
  }
  async function stopTurn() {
    const pendingRequest = requestRef.current;
    await stop();
    if (pendingRequest)
      try {
        await json('chat/' + pendingRequest + '/stop', { method: 'POST' });
      } catch {
        /* The request may not have reached the server yet. */
      }
    setNotice(
      'Response stopped. Any entries already saved remain in Records. Retrying this turn will not duplicate them.',
    );
    onFinish();
  }
  return (
    <section className="kidney-conversation" aria-label="Health conversation">
      {loadError && (
        <div className="kidney-chat-alert" role="alert">
          {loadError}
          <button onClick={() => location.reload()}>Reload conversation</button>
        </div>
      )}
      <div
        className="kidney-chat-feed"
        ref={feed}
        role="log"
        aria-label="Messages"
        aria-live="polite"
        onScroll={() => {
          const el = feed.current;
          if (!el) return;
          const away = el.scrollHeight - el.scrollTop - el.clientHeight > 80;
          followLatest.current = !away;
          setAwayFromBottom(away);
        }}
      >
        {hasOlder && (
          <button
            className="kidney-chat-text-button kidney-chat-older"
            disabled={busy || olderLoading}
            onClick={() => void loadOlder()}
          >
            {olderLoading ? 'Loading…' : 'Load older messages'}
          </button>
        )}
        {!loaded ? (
          <PageLoader inline label="Loading your conversation" />
        ) : (
          !messages.length && (
            <div className="kidney-chat-empty">
              <h2>What can I help with?</h2>
              <p>A question, a health update, or a look at your records.</p>
              <div className="kidney-chat-starters">
                {[
                  {
                    label: 'Check my fluids',
                    Icon: Droplet,
                    text: 'How much water have I logged today?',
                  },
                  {
                    label: 'Explore my lab results',
                    Icon: Activity,
                    text: 'Show my creatinine history',
                  },
                  {
                    label: 'Reflect on my week',
                    Icon: CalendarDays,
                    text: 'Summarize my week',
                  },
                ].map(({ label, Icon, text }) => (
                  <button
                    key={text}
                    onClick={() => {
                      setInput(text);
                      setNotice('');
                      composer.current?.focus();
                    }}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
            </div>
          )
        )}
        {messages.map((message, messageIndex) => {
          const request = messages
            .slice(0, messageIndex)
            .reverse()
            .find((item) => item.role === 'user');
          const isLatest = message.id === lastAssistantId;
          return (
            <ConversationMessage
              key={message.id}
              message={message}
              question={
                request?.parts
                  .filter((part) => part.type === 'text')
                  .map((part) => part.text)
                  .join(' ') ?? ''
              }
              timezone={timezone}
              busy={busy}
              isLatest={isLatest}
              copied={copied === message.id}
              canRetry={consent && loaded}
              onRetry={isLatest && !error ? retry : undefined}
              onCopy={async () => {
                try {
                  await navigator.clipboard.writeText(
                    message.parts
                      .filter((part) => part.type === 'text')
                      .map((part) => displayAssistantText(part.text))
                      .join('\n'),
                  );
                  setCopied(message.id);
                } catch {
                  setNotice(
                    'Unable to copy. You can select the response text to copy it.',
                  );
                }
              }}
            />
          );
        })}
        {busy &&
          (messages.at(-1)?.role !== 'assistant' ||
            !messages
              .at(-1)
              ?.parts.some((part) => part.type === 'text' && part.text.trim())) && (
            <ThinkingIndicator />
          )}
      </div>
      {(error || notice) && (
        <div
          className={error ? 'kidney-chat-alert' : 'kidney-chat-notice'}
          role={error ? 'alert' : 'status'}
        >
          {error?.message || notice}
        </div>
      )}
      {!busy &&
        messages.some((message) => message.role === 'user') &&
        (error || !lastAssistantId) && (
          <button
            disabled={!consent || !loaded}
            className="kidney-chat-text-button"
            onClick={retry}
          >
            <RotateCcw size={14} />
            Try again
          </button>
        )}
      <div className="kidney-chat-input-area">
        {awayFromBottom && (
          <button
            className="kidney-chat-latest"
            aria-label="Scroll to latest messages"
            title="Latest messages"
            onClick={() => {
              followLatest.current = true;
              setAwayFromBottom(false);
              feed.current?.scrollTo({
                top: feed.current.scrollHeight,
                behavior: 'smooth',
              });
            }}
          >
            <ArrowDown size={18} />
          </button>
        )}
        <label className="kidney-chat-consent">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(e) => {
              const allowed = e.target.checked;
              consentRef.current = allowed;
              setConsent(allowed);
              try {
                if (allowed) localStorage.setItem(consentKey, 'true');
                else localStorage.removeItem(consentKey);
              } catch {
                // Keep the choice in memory when the browser blocks local storage.
              }
            }}
          />
          <span>Allow Gemini to process this chat and relevant health records.</span>
        </label>
        <form
          className="kidney-chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <textarea
            ref={composer}
            aria-label="Message your companion"
            placeholder="Ask Bean anything"
            value={input}
            disabled={!loaded || !!loadError}
            onChange={(e) => setInput(e.target.value)}
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className="kidney-chat-input-actions">
            <details ref={composerOptions} className="kidney-chat-quick-actions">
              <summary aria-label="Quick actions" title="Quick actions">
                <Plus size={20} />
              </summary>
              <div>
                {[
                  ['Log water', 'I drank '],
                  ['Add a medicine', 'Please add medicine '],
                  ['View medications', 'Show my medications'],
                ].map(([title, text]) => (
                  <button
                    key={title}
                    type="button"
                    disabled={busy || !loaded}
                    onClick={() => {
                      setInput(text);
                      composerOptions.current?.removeAttribute('open');
                      composer.current?.focus();
                    }}
                  >
                    {title}
                  </button>
                ))}
              </div>
            </details>
            {busy ? (
              <button
                type="button"
                aria-label="Stop response"
                title="Stop response"
                onClick={() => void stopTurn()}
              >
                <Square size={16} fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || !loaded || !!loadError}
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp size={20} />
              </button>
            )}
          </div>
        </form>
      </div>
      <small className="kidney-chat-footnote">
        Bean can make mistakes. Your clinician guides your care.
      </small>
    </section>
  );
}
