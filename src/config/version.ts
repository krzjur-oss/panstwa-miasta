declare const __APP_VERSION__: string | undefined;

/**
 * Single runtime accessor for the application version.
 * In frontend builds Vite injects the value directly from package.json via __APP_VERSION__.
 * The fallback matches package.json and is verified by tests/release.test.ts.
 */
export const APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
    ? __APP_VERSION__.trim()
    : '0.9.0';

export const APP_RELEASE_STAGE = 'wydanie przedpremierowe';
export const APP_DISPLAY_VERSION = `v${APP_VERSION}`;
