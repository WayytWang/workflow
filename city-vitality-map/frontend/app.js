// Global state
let allCities = [];
let selectedCity = null;
let selectedProvince = '';
let mapChart = null;

async function fetchCities() {
  const resp = await fetch('/api/cities');
  if (!resp.ok) throw new Error(`fetch failed: ${resp.status}`);
  allCities = await resp.json();
}

function renderMap(cities) {
  if (!mapChart) {
    mapChart = echarts.init(document.getElementById('map-container'));
  }

  const counts = cities.map(c => c.event_count);
  const minCount = Math.min(...counts);
  const maxCount = Math.max(...counts);

  const scatterData = cities.map(c => {
    const isSelected = selectedCity && selectedCity.city === c.city;
    const dimmed = selectedProvince && c.province !== selectedProvince;

    return {
      name: c.city,
      value: [c.lng, c.lat, c.event_count],
      province: c.province,
      cityData: c,
      // 高亮选中城市：放大 + 金色描边
      symbolSize: isSelected
        ? 24
        : (maxCount === minCount ? 10 : 8 + ((c.event_count - minCount) / (maxCount - minCount)) * 18),
      itemStyle: {
        opacity: dimmed ? 0.3 : 1,
        borderColor: isSelected ? '#ffd700' : 'transparent',
        borderWidth: isSelected ? 2 : 0,
      }
    };
  });

  const option = {
    backgroundColor: '#0f1117',
    tooltip: {
      trigger: 'item',
      formatter: (p) => `${p.name} · 演出 ${p.value[2]} 场`
    },
    geo: {
      map: 'china',
      roam: true,
      itemStyle: { areaColor: '#1a1d2e', borderColor: '#3a3f55' },
      emphasis: { itemStyle: { areaColor: '#2a2d4e' } }
    },
    visualMap: {
      min: minCount,
      max: maxCount,
      calculable: false,
      show: true,
      orient: 'vertical',
      left: 10,
      bottom: 40,
      inRange: { color: ['#1a3a6e', '#2a5fb0', '#4a8ff0', '#6ab4ff', '#a0d4ff'] },
      textStyle: { color: '#ccc' }
    },
    series: [{
      type: 'scatter',
      coordinateSystem: 'geo',
      data: scatterData,
      encode: { value: 2 },
    }]
  };

  mapChart.setOption(option, true);
}

function bindMapEvents() {
  mapChart.on('click', 'series', (params) => {
    selectCity(params.data.cityData);
  });

  // 点击 geo 空白区域取消选中
  mapChart.getZr().on('click', (e) => {
    if (!e.target) {
      clearSelection();
    }
  });
}

function selectCity(city) {
  selectedCity = city;
  showDetail(city);
  renderMap(allCities);
  highlightRankingItem(city.city);
}

function clearSelection() {
  selectedCity = null;
  hideDetail();
  renderMap(allCities);
  clearRankingHighlight();
}

function renderRanking(cities) {
  const sorted = [...cities].sort((a, b) => b.event_count - a.event_count);
  const list = document.getElementById('ranking-list');
  list.innerHTML = '';

  sorted.forEach((city, i) => {
    const li = document.createElement('li');
    li.className = 'ranking-item' + (selectedCity?.city === city.city ? ' active' : '');
    li.dataset.cityName = city.city;  // 用 data 属性存城市名，避免文本匹配问题
    li.innerHTML = `
      <span class="rank-index ${i < 3 ? 'top3' : ''}">${i + 1}</span>
      <span class="rank-city">${city.city}<span class="rank-province">${city.province}</span></span>
      <span class="rank-count">${city.event_count}</span>
    `;
    li.addEventListener('click', () => selectCity(city));
    list.appendChild(li);
  });
}

// 使用 data-city-name 精确匹配，避免前缀误匹配（如"吉林"匹配"吉林市"）
function highlightRankingItem(cityName) {
  document.querySelectorAll('.ranking-item').forEach(el => {
    el.classList.toggle('active', el.dataset.cityName === cityName);
  });
}

function clearRankingHighlight() {
  document.querySelectorAll('.ranking-item').forEach(el => el.classList.remove('active'));
}

function initProvinceFilter() {
  const provinces = [...new Set(allCities.map(c => c.province))].sort();
  const select = document.getElementById('province-filter');
  provinces.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p;
    select.appendChild(opt);
  });

  select.addEventListener('change', () => {
    selectedProvince = select.value;
    const filtered = selectedProvince
      ? allCities.filter(c => c.province === selectedProvince)
      : allCities;
    renderRanking(filtered);
    renderMap(allCities);  // 地图全量渲染，透明度由 selectedProvince 控制
  });
}

function showDetail(city) {
  document.getElementById('detail-city-name').textContent = city.city;
  document.getElementById('detail-total').textContent = `演出总场次：${city.event_count} 场`;
  document.getElementById('detail-breakdown').innerHTML = `
    <li><span class="label">演唱会</span><span class="value">${city.breakdown.concert} 场</span></li>
    <li><span class="label">音乐节</span><span class="value">${city.breakdown.music_festival} 场</span></li>
    <li><span class="label">话剧/戏剧</span><span class="value">${city.breakdown.theater} 场</span></li>
  `;
  document.getElementById('detail-panel').classList.remove('hidden');
}

function hideDetail() {
  document.getElementById('detail-panel').classList.add('hidden');
}

function bindDetailClose() {
  document.getElementById('detail-close').addEventListener('click', () => clearSelection());
}

async function init() {
  try {
    await fetchCities();
  } catch (e) {
    console.error('初始化失败 (数据加载):', e);
    return;
  }

  // 使用 DataV GeoJSON 注册中国地图
  try {
    const geoResp = await fetch('https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json');
    const geoJson = await geoResp.json();
    echarts.registerMap('china', geoJson);
  } catch (e) {
    console.error('地图数据加载失败:', e);
    return;
  }

  try {
    renderMap(allCities);
    bindMapEvents();
    window.addEventListener('resize', () => mapChart?.resize());
  } catch (e) {
    console.error('地图初始化失败:', e);
  }

  renderRanking(allCities);
  initProvinceFilter();
  bindDetailClose();
}

init();
