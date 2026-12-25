import type { UserModelMessage } from 'ai';
export function originalDocumentContent(
  input: { bytes: Uint8Array; mimeType: string; pageCount: number },
  instruction: string,
): UserModelMessage['content'] {
  return [
    {
      type: 'text',
      text: `${instruction} The attachment contains ${input.pageCount} original document ${input.pageCount === 1 ? 'page' : 'pages'}. Read the file itself, including tables, handwriting, images and layout. Original page numbers are 1-based; an image is page 1.`,
    },
    {
      type: 'file',
      data: input.bytes,
      mediaType: input.mimeType,
    },
  ];
}
