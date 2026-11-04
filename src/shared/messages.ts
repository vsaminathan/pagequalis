/**
 * Sent by the service worker to an already-open side panel when the toolbar icon is clicked. It carries the window
 * of the clicked tab (`windowId`) because runtime messages reach the panel of EVERY window; a panel must only scan
 * when the click was in its own window.
 */
export const SCAN_REQUESTED = 'pagequalis:scan-requested';
