// Voice with what the visitor's browser already has: no server of ours and no key.
// Listening: the browser's speech recognition. The browser (not this code) decides where the sound is processed; some browsers send it to an online service (MDN, SpeechRecognition). The widget says so before the first use.
// Speaking: only voices the browser reports as installed on the device (`localService`), so the text of an answer is not sent anywhere to be read aloud.
export function createVoice(win, lang) {
  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
  const synth = win.speechSynthesis;
  const locale = lang === "pl" ? "pl-PL" : "en-US";
  let rec = null;
  let speaking = 0;

  const localVoice = () =>
    (synth?.getVoices?.() || []).filter((v) => v.localService && v.lang.toLowerCase().replace("_", "-").startsWith(lang)).sort((a, b) => Number(b.default) - Number(a.default))[0] || null;

  return {
    canListen: !!Recognition && win.isSecureContext !== false,
    canSpeak: () => !!synth && !!win.SpeechSynthesisUtterance && !!localVoice(),
    onVoices(fn) {
      synth?.addEventListener?.("voiceschanged", fn);
      return () => synth?.removeEventListener?.("voiceschanged", fn);
    },
    get listening() {
      return !!rec;
    },
    listen({ onStart, onText, onDone, onError }) {
      this.stop();
      this.quiet();
      const r = new Recognition();
      rec = r;
      r.lang = locale;
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      let finalText = "";
      let failed = false;
      r.onstart = () => rec === r && onStart();
      r.onresult = (e) => {
        if (rec !== r) return;
        let interim = "";
        finalText = "";
        for (const result of e.results) (result.isFinal ? (finalText += result[0].transcript) : (interim += result[0].transcript));
        onText((finalText + interim).trim());
      };
      r.onerror = (e) => {
        if (rec !== r) return;
        failed = true;
        onError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "micBlocked" : e.error === "no-speech" ? "micNothing" : e.error === "aborted" ? null : "micFailed");
      };
      r.onend = () => {
        if (rec !== r) return;
        rec = null;
        onDone(failed ? "" : finalText.trim());
      };
      try {
        r.start();
      } catch {
        rec = null;
        onError("micFailed");
        onDone("");
      }
    },
    stop() {
      const r = rec;
      rec = null;
      try {
        r?.abort();
      } catch {
        /* already stopped */
      }
    },
    /** Reads `text` aloud, sentence by sentence (some browsers cut long utterances off). Returns false when the device has no local voice for the language. */
    speak(text, { onStart, onEnd } = {}) {
      const voice = synth && win.SpeechSynthesisUtterance && localVoice();
      if (!voice) return false;
      this.quiet();
      const run = ++speaking;
      const parts = String(text).match(/[^.!?…]+[.!?…]*\s*/g) || [String(text)];
      parts.forEach((part, i) => {
        const u = new win.SpeechSynthesisUtterance(part);
        u.voice = voice;
        u.lang = voice.lang;
        if (i === 0) u.onstart = () => run === speaking && onStart?.();
        if (i === parts.length - 1) u.onend = u.onerror = () => run === speaking && onEnd?.();
        synth.speak(u);
      });
      return true;
    },
    quiet() {
      speaking++;
      synth?.cancel?.();
    },
  };
}
