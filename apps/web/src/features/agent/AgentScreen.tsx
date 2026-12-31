import { BeanMascot } from '../../ui/BeanMascot';
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, MessageCircle, Trash2, PanelLeft, SquarePen, X } from 'lucide-react';
import { readConversation, rememberConversation } from '../../auth/storage';
import { data as json } from '../../api';
import { Conversation } from './Conversation';

type Thread = { id: string; title: string };

export function AgentScreen({
  onRecordsChanged,
  timezone,
  onExit,
}: {
  onExit: () => void;
  onRecordsChanged: () => void;
  timezone: string;
}) {
  const [conversation, setConversation] = useState(readConversation);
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
  const pendingThreads = useRef<AbortController | null>(null);
  const loadThreads = () => {
    pendingThreads.current?.abort();
    const controller = new AbortController();
    pendingThreads.current = controller;
    const { signal } = controller;
    return json<Thread[]>('conversations', { signal })
      .then((list) => {
        if (signal.aborted) return;
        setThreads(list);
        setError('');
      })
      .catch((e) => {
        if (!signal.aborted) setError((e as Error).message);
      });
  };
  useEffect(() => {
    void loadThreads();
    return () => pendingThreads.current?.abort();
  }, []);
  useEffect(() => {
    rememberConversation(conversation);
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
        <h1 className="sr-only">Ask Bean</h1>
        <span className="kidney-chat-header-mascot">
          <BeanMascot size={48} />
        </span>
        <div className="flex gap-2">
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
        </div>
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
