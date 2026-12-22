/// <reference types="vite/client" />

// Optional host integrations the original page probed for on `window`.
interface Window {
  webkitAudioContext?: typeof AudioContext;
  claude?: {
    hot?: {
      snapshot?: (fn: () => unknown) => void;
      ready?: (boot: (d?: any) => void) => void;
      data?: any;
    };
  };
}
