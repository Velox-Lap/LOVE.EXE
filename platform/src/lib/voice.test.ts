import { describe, expect, it } from 'vitest';
import { createVoiceMessageMarker, parseVoiceMessageMarker } from './voice';

describe('private voice message markers', () => {
  const validId = 'b3a1c2d4-5e6f-4789-8abc-1234567890ab';

  it('encodes a valid media UUID in a compact chat marker', () => {
    const marker = createVoiceMessageMarker(validId);
    expect(marker).toBe('[[love-voice:' + validId + ']]');
    expect(parseVoiceMessageMarker(marker)).toBe(validId);
  });

  it('rejects malformed attachment IDs when creating markers', () => {
    expect(() => createVoiceMessageMarker('../other-file')).toThrow(/valid UUID/);
    expect(() => createVoiceMessageMarker('')).toThrow(/valid UUID/);
  });

  it('does not parse partial markers or arbitrary text as voice attachments', () => {
    expect(parseVoiceMessageMarker('[[love-voice:123]]')).toBeNull();
    expect(parseVoiceMessageMarker('hello [[love-voice:' + validId + ']]')).toBeNull();
    expect(parseVoiceMessageMarker('')).toBeNull();
  });

  it('accepts only canonical UUID-shaped IDs', () => {
    expect(parseVoiceMessageMarker('[[love-voice:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa]]')).toBeNull();
  });
});
