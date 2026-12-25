import { createUIMessageStream, createUIMessageStreamResponse } from 'ai';
import type { AgentMessage } from '../repositories/conversations';

export function replayMessage(message: AgentMessage) {
  return createUIMessageStreamResponse({
    headers: { 'Cache-Control': 'no-store' },
    stream: createUIMessageStream<AgentMessage>({
      execute: ({ writer }) => {
        writer.write({
          type: 'start',
          messageId: message.id,
          messageMetadata: message.metadata,
        });
        for (const [i, part] of message.parts.entries()) {
          if (part.type === 'data-medicalReferences') {
            writer.write(part);
          } else if (part.type === 'text') {
            const id = `text-${i}`;
            writer.write({ type: 'text-start', id });
            writer.write({ type: 'text-delta', id, delta: part.text });
            writer.write({ type: 'text-end', id });
          } else if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
            const p = part as Extract<
              AgentMessage['parts'][number],
              { toolCallId: string }
            >;
            const toolName = p.type === 'dynamic-tool' ? p.toolName : p.type.slice(5);
            if ('input' in p)
              writer.write({
                type: 'tool-input-available',
                toolCallId: p.toolCallId,
                toolName,
                input: p.input,
              });
            if (p.state === 'output-available')
              writer.write({
                type: 'tool-output-available',
                toolCallId: p.toolCallId,
                output: p.output,
              });
            else if (p.state === 'output-error')
              writer.write({
                type: 'tool-output-error',
                toolCallId: p.toolCallId,
                errorText: p.errorText,
              });
          }
        }
        writer.write({ type: 'finish', messageMetadata: message.metadata });
      },
    }),
  });
}
