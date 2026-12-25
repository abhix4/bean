import { toolResultSchema } from '../../../../../packages/shared/src/agent';

export function collapseReadResults(request: string) {
  const summary =
    /\b(?:summari[sz]e|summary|overview|brief|briefly|explain|insights?)\b|tell me about/i.test(
      request,
    );
  const view = /\b(?:show|list|display|view|chart|graph|plot)\b/i.test(request);
  return summary || !view;
}

export function isReadResult(output: unknown) {
  const result = toolResultSchema.safeParse(output);
  if (!result.success) return false;
  const value = result.data;
  if (
    value.kind === 'log' ||
    value.kind === 'medication-draft' ||
    value.kind === 'error' ||
    value.kind === 'clarification'
  )
    return false;
  return value.kind !== 'medical' || value.saved !== true;
}

/** Keep citation markers in the stored response while presenting clean chat prose. */
export function displayAssistantText(text: string) {
  return text
    .replace(/[ \t]*\[(?:K[1-5]\s*[,;]\s*)*K[1-5]\](?=\s|[.,:;!?)]|$)/gi, '')
    .replace(
      /\n\nReference provenance was checked; medical claim support has not been independently verified\.$/,
      '',
    )
    .replace(/Open the Medical references cards/g, 'Open Sources');
}
