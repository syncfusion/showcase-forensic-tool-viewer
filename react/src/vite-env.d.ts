/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Syncfusion license key, from the build environment (.env.example); never committed. */
  readonly VITE_SYNCFUSION_LICENSE_KEY?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
