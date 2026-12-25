import { isConversationOnly } from '../../../../../packages/shared/src/chat-intent';
import { BeanMascot } from '../../ui/BeanMascot';
import { collapseReadResults, isReadResult } from './presentation';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, validateUIMessages, type UIMessage } from 'ai';
import {
  Plus,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  MessageCircle,
  Square,
  Trash2,
  PanelLeft,
  SquarePen,
  X,
  Copy,
  Check,
  Droplet,
  Activity,
  CalendarDays,
  RotateCcw,
} from 'lucide-react';
import type { AgentMetadata } from '../../../../../packages/shared/src/agent';
import { authHeaders, conversationStorageKey } from '../../auth/firebase';
import { ToolResult } from './ToolResult';
type Message = UIMessage<AgentMetadata>;
type Thread = { id: string; title: string };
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
async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as { data: T; error?: { message: string } };
  if (!r.ok) throw Error(body.error?.message || 'Unable to load this conversation');
  return body.data;
}
export function AgentScreen({
  onRecordsChanged,
  timezone,
  onExit,
}: {
  onExit: () => void;
  onRecordsChanged: () => void;
  timezone: string;
}) {
  const [conversation, setConversation] = useState(
    () => localStorage.getItem(conversationStorageKey()) || crypto.randomUUID(),
  );
  const [threads, setThreads] = useState<Thread[]>([]),
    [running, setRunning] = useState(false),
    [error, setError] = useState(''),
    [historyOpen, setHistoryOpen] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false),
    [deleting, setDeleting] = useState(false);
  const historyPanel = useRef<HTMLElement>(null),
    historyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (historyOpen)
      historyPanel.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [historyOpen]);
  const closeHistory = () => {
    setHistoryOpen(false);
    setConfirmDelete(false);
    historyButton.current?.focus();
  };
  const loadThreads = () => {
    return json<Thread[]>('conversations')
      .then((list) => {
        setThreads(list);
        setError('');
      })
      .catch((e) => setError((e as Error).message));
  };
  useEffect(() => {
    loadThreads();
  }, []);
  useEffect(() => {
    localStorage.setItem(conversationStorageKey(), conversation);
  }, [conversation]);
  return (
    <div className="kidney-chat-screen">
      <header className="kidney-chat-heading">
        <button
          className="kidney-chat-icon-button"
          aria-label="Back to Home"
          onClick={onExit}
        >
          <ArrowLeft size={21} />
        </button>
        <h1 className="bean-chat-brand">
          <span>
            Bean AI<small>Your health companion</small>
          </span>
        </h1>
        <button
          ref={historyButton}
          className="kidney-chat-icon-button"
          aria-label="Conversation history"
          aria-expanded={historyOpen}
          aria-controls="bean-chat-history"
          onClick={() => setHistoryOpen(true)}
        >
          <PanelLeft size={21} />
        </button>

        <button
          disabled={running || deleting}
          className="kidney-chat-icon-button"
          title="New conversation"
          aria-label="New conversation"
          onClick={() => setConversation(crypto.randomUUID())}
        >
          <SquarePen size={21} />
        </button>
        <BeanMascot size={28} />
      </header>
      {historyOpen && (
        <div className="kidney-chat-drawer-layer" onClick={closeHistory}>
          <aside
            ref={historyPanel}
            id="bean-chat-history"
            className="kidney-chat-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Conversation history"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                closeHistory();
              }
              if (e.key === 'Tab') {
                const items = Array.from(
                  e.currentTarget.querySelectorAll<HTMLButtonElement>(
                    'button:not(:disabled)',
                  ),
                );
                const first = items[0],
                  last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                }
                if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <div className="kidney-chat-drawer-heading">
              <strong>Bean</strong>
              <button
                className="kidney-chat-icon-button"
                aria-label="Close history"
                onClick={closeHistory}
              >
                <X size={19} />
              </button>
            </div>
            <button
              className="kidney-chat-new-thread"
              disabled={running || deleting}
              onClick={() => {
                setConversation(crypto.randomUUID());
                closeHistory();
              }}
            >
              <SquarePen size={18} />
              New conversation
            </button>
            <h2>Your chats</h2>
            <div className="kidney-chat-thread-list">
              {!threads.length && <p>Your conversations will appear here.</p>}
              {threads.map((thread) => (
                <button
                  key={thread.id}
                  disabled={running || deleting}
                  aria-pressed={conversation === thread.id}
                  onClick={() => {
                    setConversation(thread.id);
                    closeHistory();
                  }}
                >
                  <MessageCircle size={15} />
                  <span>{thread.title}</span>
                </button>
              ))}
            </div>
            {threads.some((thread) => thread.id === conversation) && (
              <div className="kidney-chat-drawer-footer">
                {confirmDelete ? (
                  <>
                    <p>Delete this chat? Your health records will stay saved.</p>
                    <div className="kidney-chat-delete-actions">
                      <button disabled={deleting} onClick={() => setConfirmDelete(false)}>
                        Cancel
                      </button>
                      <button
                        disabled={running || deleting}
                        onClick={async () => {
                          setDeleting(true);
                          try {
                            await json('conversations/' + conversation, {
                              method: 'DELETE',
                            });
                            setConversation(crypto.randomUUID());
                            await loadThreads();
                            closeHistory();
                          } catch (e) {
                            setError((e as Error).message);
                          } finally {
                            setDeleting(false);
                          }
                        }}
                      >
                        {deleting ? 'Deleting…' : 'Delete conversation'}
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    disabled={running || deleting}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={15} />
                    Delete chat
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
      {error && (
        <p className="kidney-chat-alert" role="alert">
          {error}
        </p>
      )}
      <Conversation
        key={conversation}
        id={conversation}
        timezone={timezone}
        onBusy={setRunning}
        onFinish={() => {
          onRecordsChanged();
          void loadThreads();
        }}
      />
    </div>
  );
}

function Conversation({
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
  const [input, setInput] = useState(''),
    [consent, setConsent] = useState(false),
    [loaded, setLoaded] = useState(false),
    [loadError, setLoadError] = useState(''),
    [notice, setNotice] = useState(''),
    [hasOlder, setHasOlder] = useState(false),
    [olderPage, setOlderPage] = useState(2),
    [olderLoading, setOlderLoading] = useState(false),
    [awayFromBottom, setAwayFromBottom] = useState(false),
    [copied, setCopied] = useState<string | null>(null);
  const consentRef = useRef(false),
    requestRef = useRef<string | null>(null),
    feed = useRef<HTMLDivElement>(null),
    composer = useRef<HTMLTextAreaElement>(null),
    composerOptions = useRef<HTMLDetailsElement>(null),
    followLatest = useRef(true);
  const transport = useMemo(
    () =>
      new DefaultChatTransport<Message>({
        api: '/api/chat',
        headers: authHeaders,
        fetch: async (url, init) => {
          const response = await fetch(url, init);
          if (response.ok) return response;
          const body = (await response.json()) as { error?: { message: string } };
          return new Response(body.error?.message || 'The companion could not finish', {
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
      if (requestRef.current)
        void authHeaders()
          .then((headers) =>
            fetch('/api/chat/' + requestRef.current + '/stop', {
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
    await stop();
    if (requestRef.current)
      try {
        await json('chat/' + requestRef.current + '/stop', { method: 'POST' });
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
          <p className="kidney-chat-loading" role="status">
            Loading your conversation…
          </p>
        ) : (
          !messages.length && (
            <div className="kidney-chat-empty">
              <span className="kidney-chat-empty-icon">
                <BeanMascot size={72} />
              </span>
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
                    <Icon size={15} />
                    <span>{label}</span>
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
          const conversationOnly = isConversationOnly(
            request?.parts
              .filter((part) => part.type === 'text')
              .map((part) => part.text)
              .join(' ') ?? '',
          );
          const collapse =
            message.role === 'assistant' &&
            collapseReadResults(
              request?.parts
                .filter((part) => part.type === 'text')
                .map((part) => part.text)
                .join(' ') ?? '',
            );
          const supporting = message.parts.filter(
            (part) =>
              collapse &&
              'state' in part &&
              part.state === 'output-available' &&
              'output' in part &&
              isReadResult(part.output),
          );
          return (
            <article
              key={message.id}
              data-role={message.role}
              className="kidney-chat-message"
              aria-label={message.role === 'user' ? 'Your message' : 'Companion response'}
            >
              <span className="sr-only">{message.role === 'user' ? 'You' : 'Bean'}</span>
              {message.parts.map((part, index) => {
                if (part.type === 'text')
                  return (
                    <div
                      className={
                        message.role === 'assistant'
                          ? 'kidney-chat-text kidney-chat-markdown'
                          : 'kidney-chat-text'
                      }
                      key={index}
                    >
                      {message.role === 'assistant' ? (
                        <Markdown
                          remarkPlugins={[remarkGfm]}
                          skipHtml
                          components={{
                            a: ({ href, children }) => (
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                {children}
                              </a>
                            ),
                            img: ({ alt }) => <span>{alt ?? '[Image]'}</span>,
                            table: ({ children }) => (
                              <div className="kidney-chat-table-scroll">
                                <table>{children}</table>
                              </div>
                            ),
                          }}
                        >
                          {part.text}
                        </Markdown>
                      ) : (
                        part.text
                      )}
                    </div>
                  );
                if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
                  if (conversationOnly) return null;
                  if (
                    'state' in part &&
                    part.state === 'output-available' &&
                    'output' in part
                  )
                    return supporting.includes(part) ? null : (
                      <ToolResult key={index} output={part.output} timezone={timezone} />
                    );
                  if ('state' in part && part.state === 'output-error')
                    return (
                      <div
                        key={index}
                        data-testid="health-tool-card"
                        className="kidney-chat-alert"
                      >
                        This operation did not complete. Please retry or check Records.
                      </div>
                    );
                  return null;
                }
                return null;
              })}
              {!conversationOnly &&
                supporting.length > 0 &&
                (!busy || message.id !== lastAssistantId) && (
                  <details className="kidney-chat-supporting-records">
                    <summary>Supporting records</summary>
                    {supporting.map(
                      (part, index) =>
                        'output' in part && (
                          <ToolResult
                            key={index}
                            output={part.output}
                            timezone={timezone}
                          />
                        ),
                    )}
                  </details>
                )}
              {message.role === 'assistant' && !busy && (
                <div className="kidney-chat-message-actions">
                  {message.parts.some(
                    (part) => part.type === 'text' && part.text.trim(),
                  ) && (
                    <button
                      className="kidney-chat-icon-button"
                      aria-label={copied === message.id ? 'Copied' : 'Copy response text'}
                      title={copied === message.id ? 'Copied' : 'Copy response text'}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            message.parts
                              .filter((part) => part.type === 'text')
                              .map((part) => part.text)
                              .join('\n'),
                          );
                          setCopied(message.id);
                        } catch {
                          setNotice(
                            'Unable to copy. You can select the response text to copy it.',
                          );
                        }
                      }}
                    >
                      {copied === message.id ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  )}
                  {message.id === lastAssistantId && !error && (
                    <button
                      disabled={!consent || !loaded}
                      className="kidney-chat-icon-button"
                      aria-label="Retry last response safely"
                      title="Retry response"
                      onClick={retry}
                    >
                      <RotateCcw size={15} />
                    </button>
                  )}
                  {copied === message.id && (
                    <span role="status" className="sr-only">
                      Response copied
                    </span>
                  )}
                </div>
              )}
              {(message.metadata?.status === 'interrupted' ||
                message.metadata?.status === 'failed') && (
                <span className="kidney-chat-partial">
                  Partial response · {message.metadata.status}
                </span>
              )}
            </article>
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
              setConsent(e.target.checked);
              consentRef.current = e.target.checked;
            }}
          />
          <span>Allow Gemini to process this chat and relevant health records.</span>
        </label>
        <div className="kidney-chat-composer">
          <form
            className="kidney-chat-form"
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
              <span className="kidney-chat-input-tip">Your health, in conversation</span>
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
        <div className="kidney-chat-composer-hint">
          <span>Shift + Enter for a new line</span>
          <span>Enter to send</span>
        </div>
      </div>
      <p className="kidney-chat-footnote">
        Bean can make mistakes. Your clinician guides your care.
      </p>
    </section>
  );
}
