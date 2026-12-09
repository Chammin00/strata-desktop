export function isAndroidApp(): boolean {
  return Boolean(
    typeof window !== 'undefined' && (window.ChamAndroid || window.StrataAndroid)
  );
}

export function getApiBase(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:4179';
  if (isAndroidApp()) {
    try {
      const saved = localStorage.getItem('strata.pc.serverUrl');
      if (saved && /^https?:\/\//i.test(saved)) return saved.replace(/\/+$/, '');
    } catch {
      // ignore
    }
    return 'http://192.168.1.67:4179';
  }
  return 'http://127.0.0.1:4179';
}
