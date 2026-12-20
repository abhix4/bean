import { Component, type ReactNode } from 'react';
import { conversationStorageKey } from '../../auth/firebase';

export class ChatBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="kidney-chat-recovery" role="alert">
        <h1>Let’s reopen Bean</h1>
        <p>
          The chat could not load. Your saved health records and conversations are still
          available.
        </p>
        <button onClick={() => window.location.reload()}>Reload app</button>
        <button
          onClick={() => {
            localStorage.setItem(conversationStorageKey(), crypto.randomUUID());
            window.location.reload();
          }}
        >
          Start a new chat
        </button>
      </section>
    );
  }
}
