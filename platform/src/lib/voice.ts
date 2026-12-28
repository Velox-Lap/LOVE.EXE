const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VOICE_MESSAGE_PATTERN = /^\[\[love-voice:([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\]\]$/i;

export function createVoiceMessageMarker(assetId: string): string {
  if (!UUID_PATTERN.test(assetId)) throw new Error('Voice attachment ID must be a valid UUID.');
  return '[[love-voice:' + assetId + ']]';
}

export function parseVoiceMessageMarker(content: string): string | null {
  return VOICE_MESSAGE_PATTERN.exec(content)?.[1] ?? null;
}
