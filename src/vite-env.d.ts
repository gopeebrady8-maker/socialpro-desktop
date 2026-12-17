/// <reference types="vite/client" />
declare module '*.png' { const src: string; export default src; }

/** App version from package.json, filled in at build time. */
declare const __APP_VERSION__: string;
