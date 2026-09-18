/* background.js — the entire service worker.
 *
 * There is deliberately almost nothing here. Storage lives in
 * chrome.storage.local (accessible from content scripts and extension
 * pages directly), so no background proxying is needed. This worker
 * exists only to open the feed when the toolbar icon is clicked.
 */
chrome.action.onClicked.addListener(function () {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/feed.html') });
});
