// pages/analytics/analytics.js
const ESP32_IP = 'http://192.168.4.1';

Page({
  data: {
    tab: 0,              // 0=单组走势  1=横向对比
    selectedGroup: 0,    // 0-based index
    groups: [],          // raw data from /api/status
    // 单组走势
    trendBars: [],       // [{temp, barH, label}, ...]
    trendStats: { avg: '--', max: '--', min: '--' },
    historySource: '',   // 数据来源：'SD卡 · N条记录' 或 '内存缓存'
    // 横向对比
    rankList: [],        // [{index, temp, hum, day, bar}]
    loading: false,
  },

  onShow() {
    this.fetchData();
  },

  // 第一步：获取实时状态 + 触发 SD 历史加载
  fetchData() {
    this.setData({ loading: true });
    wx.request({
      url: `${ESP32_IP}/api/status`,
      method: 'GET',
      timeout: 5000,
      success: (res) => {
        if (res.data && res.data.code === 200) {
          const groups = res.data.data;
          this.setData({ groups });
          this.buildRank(groups);
          // 立刻用内存缓存渲染走势图，不等 SD 卡
          this.buildTrend(groups, this.data.selectedGroup, []);
          // 再去拉 SD 卡历史，有数据时会覆盖更新
          this.fetchSdHistory(this.data.selectedGroup, groups);
        } else {
          this.setData({ loading: false });
        }
      },
      fail: () => {
        wx.showToast({ title: '未连接 Moss-AI', icon: 'none' });
        this.setData({ loading: false });
      },
    });
  },

  // 第二步：从 SD 卡读取当前选中舱室的历史曲线
  fetchSdHistory(groupIdx, groups) {
    const grps = groups || this.data.groups;
    wx.request({
      url: `${ESP32_IP}/api/history?group=${groupIdx + 1}`,
      method: 'GET',
      timeout: 8000,
      success: (res) => {
        const rows = (res.data && res.data.code === 200 && res.data.rows) ? res.data.rows : [];
        this.buildTrend(grps, groupIdx, rows);
      },
      fail: () => this.buildTrend(grps, groupIdx, []),
      complete: () => this.setData({ loading: false }),
    });
  },

  onTabChange(e) {
    this.setData({ tab: e.currentTarget.dataset.tab });
  },

  // 切换舱室时重新拉取 SD 历史
  onGroupChange(e) {
    const idx = parseInt(e.detail.value);
    this.setData({ selectedGroup: idx, loading: true });
    this.fetchSdHistory(idx);
  },

  // 优先使用 SD 卡数据（长期记录），无 SD 则降级到内存 24h 缓存
  buildTrend(groups, idx, sdRows) {
    const g = groups[idx];
    if (!g) return;
    let hist, labels, source;
    if (sdRows && sdRows.length > 0) {
      hist   = sdRows.map(r => r.temp);
      labels = sdRows.map(r => `D${r.day}-${Math.floor(r.elapsed / 3600) % 24}h`);
      source = `SD卡 · ${hist.length}条`;
    } else {
      hist   = g.history_temp || [];
      labels = hist.map((_, i) => `${i + 1}h`);
      source = hist.length ? '内存缓存' : '';
    }
    const maxT  = hist.length ? Math.max(...hist) : 1;
    const minT  = hist.length ? Math.min(...hist) : 0;
    const range = maxT - minT || 1;
    const trendBars = hist.map((t, i) => ({
      temp: t.toFixed(1),
      barH: Math.round(((t - minT) / range) * 140 + 20),
      label: labels[i] || `${i + 1}`
    }));
    const avg = hist.length
      ? (hist.reduce((a, b) => a + b, 0) / hist.length).toFixed(1)
      : '--';
    this.setData({
      trendBars,
      trendStats: {
        avg,
        max: hist.length ? maxT.toFixed(1) : '--',
        min: hist.length ? minT.toFixed(1) : '--',
      },
      historySource: source,
    });
  },

  buildRank(groups) {
    const sorted = groups.slice().sort((a, b) => b.temp - a.temp);
    const maxTemp = sorted[0] ? sorted[0].temp : 1;
    const rankList = sorted.map(g => ({
      index:  g.group,
      temp:   g.temp > 0 ? g.temp.toFixed(1) : '--',
      hum:    g.hum  > 0 ? g.hum.toFixed(1)  : '--',
      day:    g.day || 1,
      barPct: maxTemp > 0 ? Math.round((g.temp / maxTemp) * 100) : 0,
    }));
    this.setData({ rankList });
  }
});
