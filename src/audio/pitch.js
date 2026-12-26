/** Pitch, and nothing else: the audio thread needs this too. */
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
