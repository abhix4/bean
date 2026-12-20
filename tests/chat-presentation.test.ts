import { isConversationOnly } from '../packages/shared/src/chat-intent';
import { describe, expect, it } from 'vitest';
import {
  collapseReadResults,
  isReadResult,
} from '../apps/web/src/features/agent/presentation';

describe('chat supporting records', () => {
  it('keeps greetings and feedback conversational without blocking mixed health requests', () => {
    for (const text of [
      'hey ther',
      'hey there',
      'hello Bean!',
      'your knowledge is very poor',
      'how are you?',
    ])
      expect(isConversationOnly(text)).toBe(true);
    for (const text of [
      'hey there, tell me about my medical history in brief',
      'hello, I drank 250 ml',
      'your knowledge is poor; log my BP 120/80',
    ])
      expect(isConversationOnly(text)).toBe(false);
  });
  it('collapses summary evidence but preserves explicit record views', () => {
    expect(
      collapseReadResults('hey there, tell me about my medical history in brief'),
    ).toBe(true);
    expect(collapseReadResults('Show a brief summary of my history')).toBe(true);
    expect(collapseReadResults('How much water have I logged today?')).toBe(true);
    expect(collapseReadResults('Show my medical timeline')).toBe(false);
    expect(collapseReadResults('Plot my creatinine results')).toBe(false);
  });
  it('collapses reads and always exposes saves, errors and unknown outputs', () => {
    const record = { id: 'entry', title: 'Example medicine', detail: '5 mg', date: null };
    const medical = {
      kind: 'medical',
      view: 'medications',
      title: 'Medications',
      records: [record],
      page: 1,
      hasMore: false,
    };
    expect(isReadResult(medical)).toBe(true);
    expect(isReadResult({ ...medical, saved: true })).toBe(false);
    expect(isReadResult({ kind: 'error', code: 'FAILED', message: 'Retry' })).toBe(false);
    expect(
      isReadResult({
        kind: 'clarification',
        code: 'CLARIFICATION_REQUIRED',
        message: 'Check units',
      }),
    ).toBe(false);
    expect(isReadResult({ kind: 'unknown' })).toBe(false);
  });
});
