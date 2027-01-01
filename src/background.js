/* background.js — the entire service worker.
 *
 * There is deliberately almost nothing here. Storage lives in
 * chrome.storage.local (accessible from content scripts and extension
 * pages directly), so no background proxying is needed. This worker
 * exists only to open the feed, from the extension icon or from the
 * overlay's Feed button. (A web page isn't allowed to open an extension
 * page itself, so the content script has to ask.)
 */
function openFeed() {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/feed.html') });
}

chrome.action.onClicked.addListener(openFeed);

chrome.runtime.onMessage.addListener(function (msg) {
  if (msg && msg.type === 'wa:open-feed') openFeed();
});
