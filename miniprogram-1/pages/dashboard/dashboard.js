// pages/dashboard/dashboard.js
Page({
    data: {
      systemStatus: '🔴 离线',
      group1Data: { temp: '--', hum: '--' }
    },
  
    // 页面加载时自动执行
    onLoad() {
      console.log("Moss-AI 控制台已加载");
    },
  
    // 按钮绑定的核心同步函数
    syncDataFromDevice() {
      wx.showLoading({ title: '数据拉取中...' });
  
      // 局域网直连 ESP32 的固定 IP 和接口
      wx.request({
        url: 'http://192.168.4.1/api/status',
        method: 'GET',
        timeout: 3000, // 3秒超时，防止死等
        success: (res) => {
          wx.hideLoading();
          if(res.statusCode === 200 && res.data.code === 200) {
            wx.showToast({ title: '同步成功', icon: 'success' });
            // 将拉取到的 JSON 数据更新到界面上
            this.setData({
              systemStatus: '🟢 已连接',
              group1Data: {
                temp: res.data.data[0].temp + '°C',
                hum: res.data.data[0].hum + '%'
              }
            });
          }
        },
        fail: (err) => {
          wx.hideLoading();
          wx.showToast({ title: '设备未连接', icon: 'error' });
          console.error("同步失败，请检查手机是否连上了 Moss-AI-Config 热点", err);
        }
      });
    }
  })