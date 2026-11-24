function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

function findVoice(lang: string): SpeechSynthesisVoice | null {
  const s = synth()
  if (!s) return null
  const voices = s.getVoices()
  const l = lang.toLowerCase()
  const base = l.split('-')[0]
  return (
    voices.find((v) => v.lang.toLowerCase().replace('_', '-') === l) ??
    voices.find((v) => v.lang.toLowerCase().replace('_', '-').split('-')[0] === base) ??
    null
  )
}

/** True if the browser has a speech voice for this BCP-47 language (e.g. "ja-JP", "hi"). */
export function hasVoice(lang: string): boolean {
  return findVoice(lang) !== null
}

/** Speak text. Returns false (and says nothing) if no voice exists for `lang`. */
export function speak(text: string, lang = 'en-US', rate = 1): boolean {
  const s = synth()
  const voice = findVoice(lang)
  if (!s || !voice) return false
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = rate
  s.speak(u)
  return true
}

export function stopSpeaking(): void {
  synth()?.cancel()
}
