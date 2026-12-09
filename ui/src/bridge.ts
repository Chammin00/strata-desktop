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
    ChamAndroid?: {
      postMessage: (rawJson: string) => void;
    };
    StrataAndroid?: {
      postMessage: (rawJson: string) => void;
    };
    __chamReceive?: (msg: HostMessage) => void;
    __strataReceive?: (msg: HostMessage) => void;
  }
}

export function isNativeHost(): boolean {
  return Boolean(window.chrome?.webview || window.ChamAndroid || window.StrataAndroid);
}

export function sendHostMessage(type: string, data: Record<string, unknown> = {}): void {
  if (window.chrome?.webview) {
    window.chrome.webview.postMessage({ type, ...data });
    return;
  }
  const androidBridge = window.ChamAndroid ?? window.StrataAndroid;
  if (androidBridge) {
    androidBridge.postMessage(JSON.stringify({ type, ...data }));
  }
}

export function subscribeHostMessages(handler: (msg: HostMessage) => void): () => void {
  const webview = window.chrome?.webview;
  if (webview) {
    const listener = (event: { data: HostMessage }) => {
      if (event.data && typeof event.data.type === 'string') {
        handler(event.data);
      }
    };
    webview.addEventListener('message', listener);
    return () => webview.removeEventListener('message', listener);
  }

  if (window.ChamAndroid || window.StrataAndroid) {
    const receiver = (msg: HostMessage) => {
      if (msg && typeof msg.type === 'string') {
        handler(msg);
      }
    };
    window.__chamReceive = receiver;
    window.__strataReceive = receiver;
    return () => {
      window.__chamReceive = undefined;
      window.__strataReceive = undefined;
    };
  }

  return () => {};
}
