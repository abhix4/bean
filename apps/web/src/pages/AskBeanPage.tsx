import { PageLoader } from '../ui/PageLoader';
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
      <Suspense fallback={<PageLoader label="Opening your companion" />}>
        <AgentScreen
          onExit={onExit}
          timezone={timezone}
          onRecordsChanged={onRecordsChanged}
        />
      </Suspense>
    </ChatBoundary>
  );
}
