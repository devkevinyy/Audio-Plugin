chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setOptions({
    path: 'sidebar.html',
    enabled: true
  });
});

// 存储最近的 authorization 信息
let recentAuthorization = null;

// 监听网络请求头，捕获 authorization 信息
chrome.webRequest.onBeforeSendHeaders.addListener(
  function(details) {
    // 检查是否是 synthesize 请求
    if (details.url.startsWith('https://chatgpt.com/backend-api/synthesize')) {
      console.log('Synthesize request headers:', details.requestHeaders);
      
      // 查找 authorization 头
      for (let header of details.requestHeaders) {
        if (header.name.toLowerCase() === 'authorization') {
          recentAuthorization = header.value;
          console.log('Captured authorization:', recentAuthorization);
          break;
        }
      }
    }
  },
  { urls: ["https://chatgpt.com/backend-api/synthesize*"] },
  ["requestHeaders"]
);

// 监听网络请求
chrome.webRequest.onBeforeRequest.addListener(
  function(details) {
    // 只处理与 synthesize 相关的请求
    if (details.url.startsWith('https://chatgpt.com/backend-api/synthesize')) {
      console.log('Synthesize request intercepted:', details.method, details.url);
      
      // 对于 GET 请求，提取 message_id 并通知内容脚本获取音频
      if (details.method === 'GET') {
        const url = new URL(details.url);
        const messageId = url.searchParams.get('message_id') || 'N/A';
        
        // 通知侧边栏开始加载
        chrome.runtime.sendMessage({ 
          action: 'newAudio', 
          loading: true,
          text: messageId
        }).catch((error) => {
          console.error('Error sending loading message to sidebar:', error);
        });
        
        // 只有当 tabId 有效时才发送消息给内容脚本
        if (details.tabId >= 0) {
          // 首先尝试发送消息给内容脚本
          chrome.tabs.sendMessage(details.tabId, {
            action: 'fetchAudio',
            url: details.url,
            messageId: messageId,
            authorization: recentAuthorization // 传递捕获的 authorization
          }).then(() => {
            console.log('Message sent to content script successfully');
          }).catch((error) => {
            console.log('Error sending message to content script:', error);
            // 如果内容脚本未准备好，尝试注入后再发送
            console.log('Attempting to inject content script...');
            chrome.scripting.executeScript({
              target: { tabId: details.tabId },
              files: ['content.js']
            }).then(() => {
              console.log('Content script injected successfully, retrying message send...');
              // 重新发送消息
              return chrome.tabs.sendMessage(details.tabId, {
                action: 'fetchAudio',
                url: details.url,
                messageId: messageId,
                authorization: recentAuthorization // 传递捕获的 authorization
              });
            }).then(() => {
              console.log('Retry message sent to content script successfully');
            }).catch((retryError) => {
              console.log('Retry failed:', retryError);
            });
          });
        }
      }
    }
  },
  { urls: ["https://chatgpt.com/backend-api/synthesize*"] },
  ["requestBody"]
);

// 监听响应完成
chrome.webRequest.onCompleted.addListener(
  function(details) {
    // 只处理与 synthesize 相关的请求
    if (details.url.startsWith('https://chatgpt.com/backend-api/synthesize') && 
        details.statusCode === 200) {
      console.log('Synthesize request completed:', details.method, details.url);
      
      // 对于 GET 请求，这是音频响应
      if (details.method === 'GET') {
        const url = new URL(details.url);
        const messageId = url.searchParams.get('message_id') || 'N/A';
      }
    }
  },
  { urls: ["https://chatgpt.com/backend-api/synthesize*"] }
);

// 监听来自内容脚本的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);
  
  if (message.action === 'testMessage') {
    console.log('Received test message from content script:', message.message);
    
    // 发送测试消息到侧边栏
    chrome.runtime.sendMessage({ 
      action: 'testMessage', 
      message: message.message 
    }).then(() => {
      console.log('Successfully sent test message to sidebar');
    }).catch((error) => {
      console.error('Error sending test message to sidebar:', error);
    });
  }
  else if (message.action === 'requestCaptured') {
    console.log('Received request info from content script:', message.request);
    
    // 发送请求信息到侧边栏
    chrome.runtime.sendMessage({ 
      action: 'newRequest', 
      request: message.request 
    }).then(() => {
      console.log('Successfully sent request info to sidebar');
    }).catch((error) => {
      console.error('Error sending request info to sidebar:', error);
    });
  }
  else if (message.action === 'synthesizeResponse') {
    console.log('Received synthesize response from content script:', message.text);
    console.log('Audio base64 length:', message.audio_base64.length);
    
    // 根据文本内容判断音频格式
    let mimeType = 'audio/mpeg'; // 默认为MP3格式（POST请求）
    
    // 如果文本是message_id，则可能是AAC格式（GET请求）
    if (message.text && message.text !== 'N/A' && message.text.length === 36) { // UUID长度为36
      mimeType = 'audio/aac'; // GET请求返回的是AAC格式
    }
    
    // 接收到内容脚本发送的音频数据
    const audioBlob = base64ToBlob(message.audio_base64, mimeType);
    const audioUrl = URL.createObjectURL(audioBlob);
    
    console.log('Sending audio data to sidebar, text:', message.text, 'mimeType:', mimeType);
    // 发送给侧边栏显示
    chrome.runtime.sendMessage({ 
      action: 'newAudio', 
      audioUrl: audioUrl, 
      text: message.text 
    }).then(() => {
      console.log('Successfully sent audio data to sidebar');
    }).catch((error) => {
      console.error('Error sending message to sidebar:', error);
    });
  }
  else if (message.action === 'fetchAudioWithToken') {
    console.log('Received fetch audio request with token:', message.messageId);
    console.log('Authorization present:', !!message.authorization);
    
    // 使用认证令牌获取音频数据
    fetchAudioWithToken(message.url, message.messageId, message.authorization);
  }
  else if (message.action === 'newAudio' && message.audio_base64) {
    console.log('Received audio data:', message.text);
    console.log('Audio base64 length:', message.audio_base64.length);
    
    // 接收到音频数据
    const audioBlob = base64ToBlob(message.audio_base64, message.mimeType || 'audio/aac');
    const audioUrl = URL.createObjectURL(audioBlob);
    
    console.log('Sending audio data to sidebar, text:', message.text, 'mimeType:', message.mimeType);
    // 发送给侧边栏显示
    chrome.runtime.sendMessage({ 
      action: 'newAudio', 
      audioUrl: audioUrl, 
      text: message.text 
    }).then(() => {
      console.log('Successfully sent audio data to sidebar');
    }).catch((error) => {
      console.error('Error sending audio data to sidebar:', error);
    });
  }
  else if (message.action === 'getCookies') {
    console.log('Received request for cookies from content script');
    
    // 获取 chatgpt.com 的 cookies
    chrome.cookies.getAll({url: 'https://chatgpt.com'}, (cookies) => {
      console.log('Sending cookies to content script:', cookies);
      
      // 发送 cookies 回复给内容脚本
      sendResponse({ 
        cookies: cookies 
      });
    });
    
    // 返回 true 表示我们会异步发送回复
    return true;
  }
});

// 使用认证令牌获取音频数据
async function fetchAudioWithToken(url, messageId, authorization) {
  console.log('Fetching audio data with authorization for:', url, messageId);
  console.log('Authorization present:', !!authorization);
  
  try {
    // 构建请求选项
    const options = {
      method: 'GET',
      redirect: 'follow'
    };
    
    // 如果有认证信息，添加到 Authorization 头
    if (authorization) {
      options.headers = {
        'Authorization': authorization
      };
    }
    
    console.log('Request options:', options);
    
    // 使用 fetch API 获取音频数据
    const response = await fetch(url, options);
    
    console.log('Response status:', response.status);
    console.log('Response headers:', [...response.headers.entries()]);
    
    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      console.log('Audio data fetched successfully, response size:', arrayBuffer.byteLength);
      
      // 将 ArrayBuffer 转换为 base64
      const base64String = arrayBufferToBase64(arrayBuffer);
      console.log('Base64 string length:', base64String.length);
      console.log('Base64 string (first 100 chars):', base64String.substring(0, 100));
      
      // 发送音频数据到侧边栏
      chrome.runtime.sendMessage({ 
        action: 'newAudio', 
        audio_base64: base64String,
        text: messageId,
        mimeType: 'audio/aac'
      }).then(() => {
        console.log('Successfully sent audio data to sidebar');
      }).catch((error) => {
        console.error('Error sending audio data to sidebar:', error);
      });
    } else {
      console.log('Failed to fetch audio data, status:', response.status);
      console.log('Response headers:', [...response.headers.entries()]);
      
      // 尝试读取错误响应体
      try {
        const errorText = await response.text();
        console.log('Error response body:', errorText);
      } catch (e) {
        console.log('Could not read error response body');
      }
      
      // 如果是 401 错误，可能是认证问题，尝试另一种方式
      if (response.status === 401) {
        console.log('Received 401 error, trying alternative approach...');
        
        // 发送错误信息到侧边栏
        chrome.runtime.sendMessage({ 
          action: 'newAudio', 
          error: 'Authentication failed (401)',
          text: messageId,
          status: response.status
        }).catch((error) => {
          console.error('Error sending error info to sidebar:', error);
        });
      }
    }
  } catch (error) {
    console.error('Error fetching audio data with authorization:', error);
  }
}

// 将 ArrayBuffer 转换为 base64 字符串
function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBlob(base64, mimeType) {
  // 移除可能存在的数据URL前缀
  const base64Data = base64.split(',')[1] || base64;
  
  try {
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  } catch (e) {
    console.error('Error converting base64 to blob:', e);
    // 返回一个空的 Blob 作为后备
    return new Blob([], { type: mimeType || 'audio/aac' });
  }
}

// 监听扩展图标点击事件，打开侧边栏
chrome.action.onClicked.addListener((tab) => {
  if (tab && tab.id) {
    console.log('Attempting to open side panel for tabId:', tab.id);
    try {
      chrome.sidePanel.open({
        tabId: tab.id
      }).then(() => {
        console.log('Side panel opened successfully for tabId:', tab.id);
      }).catch((error) => {
        console.error('Error opening side panel:', error);
      });
    } catch (error) {
      console.error('Error opening side panel:', error);
    }
  } else {
    console.error('Could not get tab ID to open side panel.');
  }
});