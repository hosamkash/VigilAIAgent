import { useCallback } from "react";
import { preferNativeDictation } from "../dictation-backend";
import { useNativeLiveDictation } from "./useNativeLiveDictation";
import { useSpeechDictation } from "./useSpeechDictation";

export function useComposerDictation(options: {
  getBaseText: () => string;
  onText: (text: string) => void;
  onError?: (message: string) => void;
}) {
  const nativeOn = preferNativeDictation();
  const native = useNativeLiveDictation({
    getBaseText: options.getBaseText,
    onText: options.onText,
    onError: nativeOn ? options.onError : undefined,
  });
  const web = useSpeechDictation({
    getBaseText: options.getBaseText,
    onText: options.onText,
    onError: nativeOn ? undefined : options.onError,
    mode: "append",
    stopOnSilence: false,
  });

  const listening = nativeOn ? native.listening : web.listening;

  const toggle = useCallback(() => {
    if (nativeOn) native.toggle();
    else web.toggle();
  }, [native, nativeOn, web]);

  const stop = useCallback(async () => {
    if (nativeOn) {
      if (native.listening) await native.stop();
      return;
    }
    if (web.listening) web.stop({ silent: true });
  }, [native, nativeOn, web]);

  return { listening, toggle, stop };
}
