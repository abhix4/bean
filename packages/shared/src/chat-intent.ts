// Standalone social messages never authorize health tools. A greeting followed by
// a health question is intentionally excluded so the real request still works.
export function isConversationOnly(text: string) {
  const value = text.trim();
  return (
    /^(?:hey|hi|hello|hiya|heya|greetings)(?:\s+(?:there|ther|bean))?[\s!?.]*$/i.test(
      value,
    ) ||
    /^(?:good\s+(?:morning|afternoon|evening)|thanks?(?:\s+you)?|thank you|how are you(?:\s+doing)?)[\s!?.]*$/i.test(
      value,
    ) ||
    /^(?:your\s+(?:knowledge|answers?|responses?|replies)\s+(?:is|are|was|were)|you\s+(?:are|were|aren't|are not))\s+(?:(?:very|really|so|quite|not)\s+)*(?:poor|bad|unhelpful|helpful|smart|good|useful|wrong|confusing|accurate|inaccurate)\s*[.!?]*$/i.test(
      value,
    )
  );
}
