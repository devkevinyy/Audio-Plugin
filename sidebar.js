let audioItems = {};

// 添加全局样式
const style = document.createElement('style');
style.textContent = `
  .audio-item {
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 16px;
    background-color: #f9f9f9;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    transition: box-shadow 0.3s ease;
  }
  
  .audio-item:hover {
    box-shadow: 0 4px 8px rgba(0,0,0,0.15);
  }
  
  .audio-item.loading {
    border-color: #2196F3;
    background-color: #e3f2fd;
  }
  
  .audio-item.error {
    border-color: #f44336;
    background-color: #ffebee;
  }
  
  .audio-item.success {
    border-color: #4CAF50;
    background-color: #e8f5e9;
  }
  
  .message-id {
    font-weight: bold;
    color: #333;
    margin-bottom: 8px;
  }
  
  .timestamp {
    color: #666;
    font-size: 0.9em;
    margin-bottom: 12px;
  }
  
  .loading-message {
    color: #2196F3;
    font-style: italic;
    margin-bottom: 12px;
  }
  
  .error-message {
    color: #f44336;
    font-weight: bold;
    margin-bottom: 12px;
  }
  
  audio {
    width: 100%;
    margin-bottom: 12px;
  }
  
  .download-link {
    display: inline-block;
    padding: 8px 16px;
    background-color: #2196F3;
    color: white;
    text-decoration: none;
    border-radius: 4px;
    transition: background-color 0.3s ease;
  }
  
  .download-link:hover {
    background-color: #1976D2;
  }
  
  .download-link:active {
    background-color: #0D47A1;
  }
  
  .empty-state {
    text-align: center;
    color: #666;
    padding: 32px;
    font-style: italic;
  }
`;
document.head.appendChild(style);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Sidebar received message:', message);
  
  if (message.action === 'testMessage') {
    console.log('Received test message:', message.message);
    displayTestMessage(message.message);
  }
  else if (message.action === 'newAudio') {
    console.log('Adding new audio to sidebar:', message.text);
    if (message.loading) {
      // 显示加载状态
      showLoading(message.text);
    } else if (message.error) {
      // 显示错误信息
      displayErrorMessage(message);
    } else {
      // 显示音频项
      addAudioItem(message);
    }
  }
});

function displayTestMessage(message) {
  const requestList = document.getElementById('audioList');
  
  // 如果是第一个消息，清除提示
  if (requestList.querySelector('p')) {
    requestList.innerHTML = '';
  }
  
  const testItem = document.createElement('div');
  testItem.className = 'audio-item';
  testItem.innerHTML = `<p><strong>Test Message:</strong> ${message}</p>`;
  requestList.prepend(testItem);
  console.log('Successfully displayed test message');
}

function showLoading(messageId) {
  const audioList = document.getElementById('audioList');
  
  // 如果是第一个项目，清除"没有合成音频"的提示
  if (audioList.querySelector('p')) {
    audioList.innerHTML = '';
  }
  
  // 检查是否已经存在该 messageId 的加载项
  const existingLoadingItem = document.getElementById(`loading-${messageId}`);
  if (existingLoadingItem) {
    return; // 如果已经存在，不需要重复添加
  }
  
  const loadingItem = document.createElement('div');
  loadingItem.id = `loading-${messageId}`;
  loadingItem.className = 'audio-item loading';
  
  if (messageId && messageId !== 'N/A') {
    const textElement = document.createElement('div');
    textElement.className = 'message-id';
    textElement.textContent = `Message ID: ${messageId}`;
    loadingItem.appendChild(textElement);
  }
  
  const timeElement = document.createElement('div');
  timeElement.className = 'timestamp';
  timeElement.textContent = `Time: ${new Date().toLocaleTimeString()}`;
  loadingItem.appendChild(timeElement);
  
  const loadingMessage = document.createElement('div');
  loadingMessage.className = 'loading-message';
  loadingMessage.textContent = 'Fetching audio...';
  loadingItem.appendChild(loadingMessage);
  
  // 添加一个简单的加载指示器
  const loadingIndicator = document.createElement('div');
  loadingIndicator.textContent = '● ● ●';
  loadingIndicator.style.animation = 'blink 1.4s infinite';
  loadingIndicator.style.textAlign = 'center';
  loadingIndicator.style.fontSize = '24px';
  loadingIndicator.style.color = '#2196F3';
  loadingItem.appendChild(loadingIndicator);
  
  // 添加动画样式
  const animationStyle = document.createElement('style');
  animationStyle.textContent = `
    @keyframes blink {
      0%, 80%, 100% {
        opacity: 0.2;
      }
      40% {
        opacity: 1;
      }
    }
  `;
  document.head.appendChild(animationStyle);
  
  audioList.prepend(loadingItem);
  console.log('Successfully displayed loading indicator');
}

function displayErrorMessage(message) {
  // 移除对应的加载项
  const messageId = message.text || 'unknown';
  const loadingItem = document.getElementById(`loading-${messageId}`);
  if (loadingItem) {
    loadingItem.remove();
  }
  
  const audioList = document.getElementById('audioList');
  
  const errorItem = document.createElement('div');
  errorItem.className = 'audio-item error';
  
  if (message.text && message.text !== 'N/A') {
    const textElement = document.createElement('div');
    textElement.className = 'message-id';
    textElement.textContent = `Message ID: ${message.text}`;
    errorItem.appendChild(textElement);
  }
  
  const timeElement = document.createElement('div');
  timeElement.className = 'timestamp';
  timeElement.textContent = `Time: ${new Date().toLocaleTimeString()}`;
  errorItem.appendChild(timeElement);
  
  const errorMessage = document.createElement('div');
  errorMessage.className = 'error-message';
  errorMessage.textContent = `Error: ${message.error}`;
  errorItem.appendChild(errorMessage);
  
  if (message.status) {
    const statusElement = document.createElement('div');
    statusElement.textContent = `Status: ${message.status}`;
    errorItem.appendChild(statusElement);
  }
  
  audioList.prepend(errorItem);
  console.log('Successfully displayed error message');
}

function addAudioItem(message) {
  // 移除对应的加载项
  const messageId = message.text || 'unknown';
  const loadingItem = document.getElementById(`loading-${messageId}`);
  if (loadingItem) {
    loadingItem.remove();
  }
  
  const audioList = document.getElementById('audioList');
  
  const audioItem = document.createElement('div');
  audioItem.className = 'audio-item success';
  
  // 显示消息ID（如果存在）
  if (message.text && message.text !== 'N/A') {
    const textElement = document.createElement('div');
    textElement.className = 'message-id';
    textElement.textContent = `Message ID: ${message.text}`;
    audioItem.appendChild(textElement);
  }
  
  // 创建时间戳
  const timeElement = document.createElement('div');
  timeElement.className = 'timestamp';
  timeElement.textContent = `Time: ${new Date().toLocaleTimeString()}`;
  audioItem.appendChild(timeElement);
  
  // 如果有 audioUrl，则创建音频元素
  if (message.audioUrl) {
    const audioElement = document.createElement('audio');
    audioElement.controls = true;
    audioElement.src = message.audioUrl;
    audioItem.appendChild(audioElement);
    
    // 根据URL判断音频格式
    const fileExtension = (message.audioUrl && message.audioUrl.includes('audio/aac')) || 
                          (message.text && message.text !== 'N/A' && message.text.length === 36) ? 
                          '.aac' : '.mp3';
    
    const downloadLink = document.createElement('a');
    downloadLink.href = message.audioUrl;
    downloadLink.download = `synthesized_audio_${Date.now()}${fileExtension}`;
    downloadLink.className = 'download-link';
    downloadLink.textContent = `Download ${fileExtension.toUpperCase()}`;
    audioItem.appendChild(downloadLink);
  } else if (message.audio_base64) {
    // 如果有 base64 数据，则创建音频元素
    const mimeType = message.mimeType || 'audio/aac';
    const audioUrl = `data:${mimeType};base64,${message.audio_base64}`;
    
    const audioElement = document.createElement('audio');
    audioElement.controls = true;
    audioElement.src = audioUrl;
    audioItem.appendChild(audioElement);
    
    // 根据 MIME 类型判断音频格式
    const fileExtension = mimeType.includes('aac') ? '.aac' : '.mp3';
    
    const downloadLink = document.createElement('a');
    downloadLink.href = audioUrl;
    downloadLink.download = `synthesized_audio_${Date.now()}${fileExtension}`;
    downloadLink.className = 'download-link';
    downloadLink.textContent = `Download ${fileExtension.toUpperCase()}`;
    audioItem.appendChild(downloadLink);
  }
  
  audioList.prepend(audioItem);
  console.log('Successfully added audio item to sidebar');
}

// 页面加载完成后显示空状态
document.addEventListener('DOMContentLoaded', function() {
  const audioList = document.getElementById('audioList');
  if (audioList && !audioList.hasChildNodes()) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'No synthesized audio yet. Interact with ChatGPT to generate audio.';
    audioList.appendChild(emptyState);
  }
  
  // 初始化编码转换功能
  initBase64Converter();
});

// 初始化 Base64 编码转换功能
function initBase64Converter() {
  const convertBtn = document.getElementById('convertBtn');
  const modal = document.getElementById('convertModal');
  const span = document.querySelector('.close');
  const convertSubmit = document.getElementById('convertSubmit');
  const base64Input = document.getElementById('base64Input');
  
  // 打开模态框
  convertBtn.onclick = function() {
    modal.style.display = 'block';
    base64Input.value = ''; // 清空输入框
  }
  
  // 关闭模态框
  span.onclick = function() {
    modal.style.display = 'none';
  }
  
  // 点击模态框外部关闭
  window.onclick = function(event) {
    if (event.target == modal) {
      modal.style.display = 'none';
    }
  }
  
  // 处理转换提交
  convertSubmit.onclick = function() {
    const base64Data = base64Input.value.trim();
    if (!base64Data) {
      alert('请输入 Base64 编码内容');
      return;
    }
    
    try {
      // 验证 Base64 格式
      if (!isValidBase64(base64Data)) {
        alert('输入的内容不是有效的 Base64 编码');
        return;
      }
      
      // 添加到音频列表
      addBase64AudioItem(base64Data);
      
      // 关闭模态框并清空输入
      modal.style.display = 'none';
      base64Input.value = '';
    } catch (error) {
      console.error('转换错误:', error);
      alert('转换过程中发生错误: ' + error.message);
    }
  }
}

// 验证 Base64 格式
function isValidBase64(str) {
  try {
    // 检查是否只包含 Base64 字符
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    if (!base64Regex.test(str)) {
      return false;
    }
    
    // 检查长度是否是4的倍数
    if (str.length % 4 !== 0) {
      return false;
    }
    
    // 尝试解码
    atob(str);
    return true;
  } catch (e) {
    return false;
  }
}

// 添加 Base64 音频项到列表
function addBase64AudioItem(base64Data) {
  const audioList = document.getElementById('audioList');
  
  // 如果是第一个项目，清除"没有合成音频"的提示
  if (audioList.querySelector('p')) {
    audioList.innerHTML = '';
  }
  
  const audioItem = document.createElement('div');
  audioItem.className = 'audio-item success';
  
  // 创建消息ID
  const textElement = document.createElement('div');
  textElement.className = 'message-id';
  textElement.textContent = 'Base64 转换音频';
  audioItem.appendChild(textElement);
  
  // 创建时间戳
  const timeElement = document.createElement('div');
  timeElement.className = 'timestamp';
  timeElement.textContent = `Time: ${new Date().toLocaleTimeString()}`;
  audioItem.appendChild(timeElement);
  
  // 创建音频元素
  const audioUrl = `data:audio/aac;base64,${base64Data}`;
  
  const audioElement = document.createElement('audio');
  audioElement.controls = true;
  audioElement.src = audioUrl;
  audioItem.appendChild(audioElement);
  
  // 创建下载链接
  const downloadLink = document.createElement('a');
  downloadLink.href = audioUrl;
  downloadLink.download = `converted_audio_${Date.now()}.aac`;
  downloadLink.className = 'download-link';
  downloadLink.textContent = 'Download AAC';
  audioItem.appendChild(downloadLink);
  
  audioList.prepend(audioItem);
  console.log('Successfully added Base64 audio item to sidebar');
}