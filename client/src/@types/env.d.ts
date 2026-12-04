declare const APP_VERSION: string;

interface ImportMeta {
  env: {
    BASE_URL: string;
    PROD: boolean;
    DEV: boolean;
    VITE_APP_GOOGLE_API_KEY?: string;
  };
  glob<T>(pattern: string, options: { eager: true }): Record<string, T>;
}

declare module "*.svg" {
  const url: string;
  export default url;
}

declare module "virtual:pwa-register" {
  export function registerSW(options?: {
    immediate?: boolean;
    onNeedRefresh?: () => void;
    onOfflineReady?: () => void;
    onRegisteredSW?: (url: string) => void;
    onRegisterError?: (error: unknown) => void;
  }): (reloadPage?: boolean) => Promise<void>;
}
