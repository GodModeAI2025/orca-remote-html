// Adapter functions for imports that normally talk to the Electron window manager and i18n.
export function isOrcaWindowForegroundFocused() {
  return document.hasFocus() && document.visibilityState === 'visible'
}
export function translate(_key, source) {
  return source
}
