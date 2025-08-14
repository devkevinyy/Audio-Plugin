// 检查是否已经执行过
if (window.hasRun) {
  console.log('Content script already running, skipping');
  // 发送一条测试消息到 background script
  chrome.runtime.sendMessage({
    action: 'testMessage',
    message: 'Content script already running'
  }).catch((error) => {
    console.error('Error sending test message to background:', error);
  });
} else {
  window.hasRun = true;
  initializeContentScript();
}

function initializeContentScript() {
  console.log('Content script loaded - start');

  // 监听来自 background script 的消息
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Content script received message:', message);
    
    if (message.action === 'fetchAudio') {
      console.log('Preparing to fetch audio data for:', message.url, message.messageId);
      // 使用从页面请求中获取的 authorization 信息
      fetchAudioWithAuthorization(message.url, message.messageId, message.authorization);
    }
  });

  console.log('Content script loaded - end');
}

// 使用 authorization 信息获取音频数据
function fetchAudioWithAuthorization(url, messageId, authorization) {
  console.log('Fetching audio with authorization for:', url, messageId);
  console.log('Authorization present:', !!authorization);
  
  // 发送 authorization 和URL给 background script
  chrome.runtime.sendMessage({ 
    action: 'fetchAudioWithToken',
    url: url,
    messageId: messageId,
    authorization: authorization
  }).then(() => {
    console.log('Successfully sent authorization and URL to background');
  }).catch((error) => {
    console.error('Error sending authorization and URL to background:', error);
  });
}