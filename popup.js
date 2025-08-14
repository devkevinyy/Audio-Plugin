document.getElementById('openSidePanel').addEventListener('click', () => {
  // 获取当前活动标签页
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    if (tabs[0] && tabs[0].id) {
      // 打开侧边栏
      chrome.sidePanel.open({
        tabId: tabs[0].id
      }).then(() => {
        // 关闭弹出窗口
        window.close();
      }).catch((error) => {
        console.error('Error opening side panel:', error);
      });
    }
  });
});