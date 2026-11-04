import { SCAN_REQUESTED } from '../shared/messages';

// Clicking the toolbar icon (1) grants the temporary "activeTab" permission for that tab,
// (2) opens the side panel, and (3) asks the panel to scan.
// sidePanel.open() must be the first call in the handler or Chrome drops the user gesture.
chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  void chrome.sidePanel
    .open({ tabId: tab.id })
    // If the panel was already open it scans on this message; a freshly opened panel scans on load.
    // With no receiver yet, sendMessage rejects, which is fine.
    .then(() => chrome.runtime.sendMessage({ type: SCAN_REQUESTED, windowId: tab.windowId }))
    .catch(() => undefined);
});
