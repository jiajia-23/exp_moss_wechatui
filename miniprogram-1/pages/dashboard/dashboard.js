// pages/dashboard/dashboard.js
const ESP32_IP = 'http://192.168.4.1';

Page({
    data: {
      isOnline: false,
      systemStatus: '离线',
      lastSync: '--',
      groups: []
    },

    onLoad() {
      this.syncDataFromDevice();
    },

    onShow() {
      // 每30秒自动刷新
      this._timer = setInterval(() => this.syncDataFromDevice(), 30000);
    },

    onHide() {
      clearInterval(this._timer);
    },

    onUnload() {
      clearInterval(this._timer);
    },

    syncDataFromDevice() {
      wx.showLoading({ title: '数据拉取中...' });
      wx.request({
        url: `${ESP32_IP}/api/status`,
        method: 'GET',
        timeout: 5000,
        success: (res) => {
          wx.hideLoading();
          if (res.statusCode === 200 && res.data.code === 200) {
            const groups = res.data.data.map(g => ({
              index:    g.group,
              temp:     g.temp > 0   ? g.temp.toFixed(1) + '°C' : '--',
              hum:      g.hum  > 0   ? g.hum.toFixed(1)  + '%'  : '--',
              fanOn:    g.fan_on,
              lightOn:  g.light_on,
              day:      g.day || 1,
              maxTemp:  g.max_temp > -50 ? g.max_temp.toFixed(1) : '--',
              minTemp:  g.min_temp < 100 ? g.min_temp.toFixed(1) : '--',
            }));
            const now = new Date();
            const t = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
            this.setData({ isOnline: true, systemStatus: '已连接', lastSync: t, groups });
          }
        },
        fail: (err) => {
          wx.hideLoading();
          this.setData({ isOnline: false, systemStatus: '离线' });
          wx.showToast({ title: '设备未连接', icon: 'error' });
        }
      });
    }
  })