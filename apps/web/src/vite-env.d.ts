/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_USE_MOCKS: string;
  readonly VITE_DEFAULT_VOICE: string;
  readonly VITE_ICGC_BASEMAP: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
