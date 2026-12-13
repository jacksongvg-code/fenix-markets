// Voz grátis do navegador (Web Speech API). Fala os alertas e ouve perguntas por microfone.

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function cleanForSpeech(t: string) {
  return t
    .replace(/\*\*/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, "")
    .replace(/✅|❌|•/g, "")
    .replace(/R:R 1:(\d)/g, "risco retorno de 1 para $1")
    .replace(/\bbps\b/g, "pontos base")
    .replace(/\bWDO\b/g, "mini dólar")
    .replace(/\bWIN\b/g, "mini índice")
    .replace(/\bUS10Y\b/g, "juros de 10 anos americanos")
    .replace(/\bDXY\b/g, "dólar global")
    .replace(/−/g, "menos ")
    .replace(/\n+/g, ". ")
    .slice(0, 420);
}

export function speak(text: string) {
  if (!canSpeak()) return;
  const u = new SpeechSynthesisUtterance(cleanForSpeech(text));
  u.lang = "pt-BR";
  u.rate = 1.05;
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang?.toLowerCase().startsWith("pt-br")) ?? voices.find((x) => x.lang?.toLowerCase().startsWith("pt"));
  if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
}

export function canListen() {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function listen(onText: (t: string) => void, onEnd: () => void): (() => void) | null {
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!C) return null;
  const r = new C();
  r.lang = "pt-BR";
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onresult = (e) => {
    const t = e.results?.[0]?.[0]?.transcript;
    if (t) onText(t);
  };
  r.onerror = () => onEnd();
  r.onend = () => onEnd();
  r.start();
  return () => r.stop();
}
