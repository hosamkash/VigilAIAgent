/** Native SFSpeech helper is macOS-only. Windows/Linux use Web Speech in WebView2. */

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function isMacOs(): boolean {
  if (typeof navigator === "undefined") return false;
  const hint = `${navigator.platform} ${navigator.userAgent}`;
  return /Mac|iPhone|iPad/i.test(hint);
}

export function preferNativeDictation(): boolean {
  return isTauriRuntime() && isMacOs();
}
