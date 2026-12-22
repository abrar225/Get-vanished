// The only job of the service worker: open the practice room.
const openPractice = () => chrome.tabs.create({ url: chrome.runtime.getURL('practice/practice.html') });

chrome.action.onClicked.addListener(openPractice);

chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id === chrome.runtime.id && message?.type === 'mcm-open-practice') openPractice();
});
