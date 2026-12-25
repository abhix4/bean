import { lazy, Suspense } from 'react';
import { ChatBoundary } from '../features/agent/ChatBoundary';

const AgentScreen = lazy(() =>
  import('../features/agent/AgentScreen').then((module) => ({
    default: module.AgentScreen,
  })),
);

export function AskBeanPage({
  timezone,
  onExit,
  onRecordsChanged,
}: {
  timezone: string;
  onExit: () => void;
  onRecordsChanged: () => void;
}) {
  return (
    <ChatBoundary>
      <Suspense
        fallback={
          <p
            className="[padding:25px] text-[#929d87] text-[length:var(--type-label)]"
            role="status"
          >
            Opening your companion…
          </p>
        }
      >
        <AgentScreen
          onExit={onExit}
          timezone={timezone}
          onRecordsChanged={onRecordsChanged}
        />
      </Suspense>
    </ChatBoundary>
  );
}
