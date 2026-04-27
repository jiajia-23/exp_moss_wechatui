// pages/logs/logs.js
const ESP32_IP = 'http://192.168.4.1';

const EVT_ICON = ['💨','💨','💡','💡','💧','💧','🌡️','🌡️','💦','💦'];
const EVT_TEXT = ['风扇开启','风扇关闭','灯带开启','灯带关闭','水泵开启','水泵关闭','温度偏高','温度偏低','湿度偏高','湿度偏低'];
const EVT_COLOR = ['on','off','on','off','on','off','alert','alert','alert','alert'];

Page({
  data: {
    events: [],
    loading: false,
    connected: false,
  },

  onShow() {
    this.fetchLogs();
  },

  fetchLogs() {
    this.setData({ loading: true });
    wx.request({
      url: `${ESP32_IP}/api/status`,
      method: 'GET',
      timeout: 5000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          const rawEvents = res.data.events || [];
          const events = rawEvents.map(ev => ({
            group:   ev.group,
            type:    ev.type,
            time:    ev.time,
            value:   ev.value,
            icon:    EVT_ICON[ev.type]  || '❓',
            text:    EVT_TEXT[ev.type]  || '未知',
            color:   EVT_COLOR[ev.type] || 'off',
            timeStr: this._fmtTime(ev.time),
          }));
          this.setData({ events, connected: true });
        }
      },
      fail: () => {
        this.setData({ connected: false });
        wx.showToast({ title: '未连接 Moss-AI', icon: 'none' });
      },
      complete: () => this.setData({ loading: false })
    });
  },

  _fmtTime(sec) {
    if (!sec) return '--';
    const d = new Date(sec * 1000);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getMonth()+1}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
});
