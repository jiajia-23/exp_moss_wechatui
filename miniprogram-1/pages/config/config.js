// pages/config/config.js
const ESP32_IP = 'http://192.168.4.1';

Page({
  data: {
    groups: [],     // 8 组配置
    pumpOn: false,
    pumpTimes: 4,       // 水泵每天次数
    pumpDuration: 30,   // 水泵每次秒数
    loading: false,
    connected: false,
    expandedIdx: -1    // 当前展开的舱室 idx（-1=全收起）
  },

  onShow() {
    this.loadStatus();
  },

  loadStatus() {
    this.setData({ loading: true });
    wx.request({
      url: `${ESP32_IP}/api/status`,
      method: 'GET',
      timeout: 5000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          const groups = res.data.data.map(g => ({
            index:         g.group,
            fanOn:         g.fan_on,
            lightOn:       g.light_on,
            manual:        g.manual,
            fan_times:     g.fan_times     !== undefined ? g.fan_times     : 12,
            fan_duration:  g.fan_duration  !== undefined ? g.fan_duration  : 60,
            light_times:   g.light_times   !== undefined ? g.light_times   : 1,
            light_duration:g.light_duration!== undefined ? g.light_duration: 43200,
            temp_min:      g.temp_min      !== undefined ? g.temp_min      : 10,
            temp_max:      g.temp_max      !== undefined ? g.temp_max      : 35,
            hum_min:       g.hum_min       !== undefined ? g.hum_min       : 30,
            hum_max:       g.hum_max       !== undefined ? g.hum_max       : 90,
          }));
          this.setData({
            groups,
            pumpOn: res.data.pump_on || false,
            connected: true
          });
        }
      },
      fail: () => {
        this.setData({ connected: false });
        wx.showToast({ title: '未连接 Moss-AI', icon: 'none' });
      },
      complete: () => this.setData({ loading: false })
    });
  },

  // 展开/收起调度面板
  onToggleExpand(e) {
    const idx = e.currentTarget.dataset.idx;
    this.setData({ expandedIdx: this.data.expandedIdx === idx ? -1 : idx });
  },

  // 切换 手动/自动 模式
  onManualToggle(e) {
    const idx = e.currentTarget.dataset.idx;
    const group = this.data.groups[idx];
    this._sendControl(group.index, group.fanOn, group.lightOn, !group.manual);
  },

  // 切换风扇
  onFanToggle(e) {
    const idx = e.currentTarget.dataset.idx;
    const group = this.data.groups[idx];
    if (!group.manual) { wx.showToast({ title: '请先开启手动模式', icon: 'none' }); return; }
    this._sendControl(group.index, !group.fanOn, group.lightOn, true);
  },

  // 切换灯带
  onLightToggle(e) {
    const idx = e.currentTarget.dataset.idx;
    const group = this.data.groups[idx];
    if (!group.manual) { wx.showToast({ title: '请先开启手动模式', icon: 'none' }); return; }
    this._sendControl(group.index, group.fanOn, !group.lightOn, true);
  },

  // 切换水泵
  onPumpToggle() {
    const newPumpOn = !this.data.pumpOn;
    wx.request({
      url: `${ESP32_IP}/api/pump`,
      method: 'POST',
      data: { on: newPumpOn },
      header: { 'content-type': 'application/json' },
      timeout: 4000,
      success: (res) => {
        if (res.data && res.data.code === 200) this.setData({ pumpOn: newPumpOn });
      },
      fail: () => wx.showToast({ title: '发送失败', icon: 'none' })
    });
  },

  // Slider 变化 — 调度参数
  onSliderChange(e) {
    const { idx, field } = e.currentTarget.dataset;
    const key = `groups[${idx}].${field}`;
    this.setData({ [key]: e.detail.value });
  },

  // 下发调度参数给设备
  onSendSchedule(e) {
    const idx = e.currentTarget.dataset.idx;
    const g = this.data.groups[idx];
    wx.request({
      url: `${ESP32_IP}/api/set_schedule`,
      method: 'POST',
      data: {
        group:          g.index,
        fan_times:      g.fan_times,
        fan_duration:   g.fan_duration,
        light_times:    g.light_times,
        light_duration: g.light_duration,
        temp_min:       g.temp_min,
        temp_max:       g.temp_max,
        hum_min:        g.hum_min,
        hum_max:        g.hum_max,
      },
      header: { 'content-type': 'application/json' },
      timeout: 4000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          wx.showToast({ title: `舱室${g.index} 下发成功`, icon: 'success' });
        } else {
          wx.showToast({ title: '设备返回错误', icon: 'none' });
        }
      },
      fail: () => wx.showToast({ title: '发送失败', icon: 'none' })
    });
  },

  // 水泵调度 Slider
  onPumpSliderChange(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value });
  },

  // 下发水泵调度
  onSendPumpSchedule() {
    wx.request({
      url: `${ESP32_IP}/api/set_schedule`,
      method: 'POST',
      data: {
        group:        9,
        fan_times:    this.data.pumpTimes,
        fan_duration: this.data.pumpDuration,
      },
      header: { 'content-type': 'application/json' },
      timeout: 4000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          wx.showToast({ title: '水泵设置已下发', icon: 'success' });
        }
      },
      fail: () => wx.showToast({ title: '发送失败', icon: 'none' })
    });
  },

  _sendControl(groupNum, fanOn, lightOn, manual) {
    wx.request({
      url: `${ESP32_IP}/api/control`,
      method: 'POST',
      data: { group: groupNum, fan: fanOn, light: lightOn, manual },
      header: { 'content-type': 'application/json' },
      timeout: 4000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          const groups = this.data.groups.map(g =>
            g.index === groupNum ? { ...g, fanOn, lightOn, manual } : g
          );
          this.setData({ groups });
        } else {
          wx.showToast({ title: '设备返回错误', icon: 'none' });
        }
      },
      fail: () => wx.showToast({ title: '发送失败', icon: 'none' })
    });
  }
});

