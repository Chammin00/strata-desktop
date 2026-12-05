import type { HostMessage } from './types';

declare global {
  interface Window {
    chrome?: {
      webview?: {
        postMessage: (message: unknown) => void;
        addEventListener: (
          type: 'message',
          listener: (event: { data: HostMessage }) => void
        ) => void;
        removeEventListener: (
          type: 'message',
          listener: (event: { data: HostMessage }) => void
        ) => void;
      };
    };
  }
}

export function isNativeHost(): boolean {
  return Boolean(window.chrome?.webview);
}

export function sendHostMessage(type: string, data: Record<string, unknown> = {}): void {
  window.chrome?.webview?.postMessage({ type, ...data });
}

export function subscribeHostMessages(handler: (msg: HostMessage) => void): () => void {
  const webview = window.chrome?.webview;
  if (!webview) {
    return () => {};
  }

  const listener = (event: { data: HostMessage }) => {
    if (event.data && typeof event.data.type === 'string') {
      handler(event.data);
    }
  };

  webview.addEventListener('message', listener);
  return () => webview.removeEventListener('message', listener);
}
