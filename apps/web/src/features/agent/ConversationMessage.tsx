import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { isConversationOnly } from '../../../../../packages/shared/src/chat-intent';
import { evidenceResultSchema } from '../../../../../packages/shared/src/agent';
import { collapseReadResults, displayAssistantText, isReadResult } from './presentation';
import { ToolResult } from './ToolResult';
import type { Message } from './types';

export function ConversationMessage({
  message,
  question,
  timezone,
  busy,
  isLatest,
  copied,
  canRetry,
  onRetry,
  onCopy,
}: {
  message: Message;
  question: string;
  timezone: string;
  busy: boolean;
  isLatest: boolean;
  copied: boolean;
  canRetry: boolean;
  onRetry?: () => void;
  onCopy: () => Promise<void>;
}) {
  const conversationOnly = isConversationOnly(question);
  const collapse = message.role === 'assistant' && collapseReadResults(question);
  const hasReply =
    message.role === 'assistant' &&
    message.parts.some(
      (part) => part.type === 'text' && displayAssistantText(part.text).trim(),
    );
  const evidenceParts = message.parts.filter(
    (part) =>
      part.type === 'data-medicalReferences' ||
      ('state' in part &&
        part.state === 'output-available' &&
        'output' in part &&
        evidenceResultSchema.safeParse(part.output).success),
  );
  const mainEvidence = evidenceParts[0];
  const evidence = evidenceResultSchema.safeParse(
    mainEvidence?.type === 'data-medicalReferences'
      ? mainEvidence.data
      : mainEvidence && 'output' in mainEvidence
        ? mainEvidence.output
        : undefined,
  );
  const supporting = message.parts.filter(
    (part) =>
      collapse &&
      !evidenceParts.includes(part) &&
      'state' in part &&
      part.state === 'output-available' &&
      'output' in part &&
      isReadResult(part.output),
  );
  return (
    <article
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
                  {displayAssistantText(part.text)}
                </Markdown>
              ) : (
                part.text
              )}
            </div>
          );
        if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
          if (conversationOnly) return null;
          if ('state' in part && part.state === 'output-available' && 'output' in part)
            return supporting.includes(part) || evidenceParts.includes(part) ? null : (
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
      {hasReply && evidence.success && evidence.data.passages.length > 0 && (
        <details className="kidney-chat-supporting-records kidney-chat-sources">
          <summary>Sources</summary>
          <ToolResult output={evidence.data} timezone={timezone} />
        </details>
      )}
      {!conversationOnly && supporting.length > 0 && (!busy || !isLatest) && (
        <details className="kidney-chat-supporting-records">
          <summary>Supporting records</summary>
          {supporting.map(
            (part, index) =>
              'output' in part && (
                <ToolResult key={index} output={part.output} timezone={timezone} />
              ),
          )}
        </details>
      )}
      {message.role === 'assistant' && !busy && (
        <div className="kidney-chat-message-actions">
          {hasReply && (
            <button
              className="kidney-chat-icon-button"
              aria-label={copied ? 'Copied' : 'Copy response text'}
              title={copied ? 'Copied' : 'Copy response text'}
              onClick={() => void onCopy()}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
          )}
          {onRetry && (
            <button
              disabled={!canRetry}
              className="kidney-chat-icon-button"
              aria-label="Retry last response safely"
              title="Retry response"
              onClick={onRetry}
            >
              <RotateCcw size={15} />
            </button>
          )}
          {copied && (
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
}
