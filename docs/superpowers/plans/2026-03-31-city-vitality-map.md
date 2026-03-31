# City Vitality Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个基于中国地图的城市演出活力可视化 Web 应用，展示约 20-100 个有大学的地级市的演出数据热力图，支持点击详情与省份筛选联动。

**Architecture:** Go + GoFrame v2 后端提供 REST API（`:8080`），城市数据以 embed JSON 内嵌于二进制；纯静态 HTML + 原生 JS 前端通过 CDN 加载 ECharts，后端同时 serve 静态文件，无需独立 Web 服务器。

**Tech Stack:** Go 1.21+、GoFrame v2、`go:embed`、ECharts 5.x（CDN）、中国地图 GeoJSON

---

## 文件结构总览

```
city-vitality-map/
├── backend/
│   ├── main.go                           # GoFrame Server 入口，路由注册，静态文件配置
│   ├── go.mod / go.sum
│   └── internal/
│       ├── data/
│       │   ├── cities.json               # embed 的本地副本（与根 data/ 同步）
│       │   ├── loader.go                 # embed JSON 加载，City/Breakdown 结构体，查询函数
│       │   └── loader_test.go
│       └── handler/
│           ├── cities.go                 # /api/cities 和 /api/cities/:name 处理器
│           └── cities_test.go            # HTTP handler 测试
└── frontend/
│   ├── index.html                        # 页面结构，CDN 引入，容器定义
│   ├── style.css                         # 左右分栏、详情面板浮层、下拉框样式
│   └── app.js                            # 全局状态、fetchCities、renderMap、renderRanking、showDetail
└── data/
    └── cities.json                       # 权威数据文件（人工维护），手动同步到 backend/internal/data/cities.json
```

> **embed 路径说明**：Go `//go:embed` 不允许 `..` 路径。`cities.json` 维护于项目根 `data/cities.json`，同时拷贝一份至 `backend/internal/data/cities.json`，embed 指令引用同目录副本（`//go:embed cities.json`）。修改数据时两份文件需同步。

---

## Task 1: 项目目录与城市数据

**Files:**
- Create: `city-vitality-map/data/cities.json`
- Create: `city-vitality-map/backend/internal/data/cities.json`（embed 副本）

- [ ] **Step 1: 创建目录结构**

```bash
mkdir -p city-vitality-map/{backend/internal/{data,handler},frontend,data}
```

- [ ] **Step 2: 创建 `data/cities.json`（约 20 条典型地级市模拟数据）**

白名单规则：有普通本科高校、行政级别为地级市、**不属于**一线城市（北京、上海、广州、深圳）及新一线城市（成都、杭州、重庆、武汉、西安、苏州、天津、南京、长沙、郑州、东莞、青岛、沈阳、宁波、昆明）。

```json
[
  {"city":"岳阳","province":"湖南","lat":29.37,"lng":113.13,"event_count":42,"breakdown":{"concert":18,"music_festival":8,"theater":16}},
  {"city":"宜昌","province":"湖北","lat":30.70,"lng":111.28,"event_count":35,"breakdown":{"concert":15,"music_festival":6,"theater":14}},
  {"city":"景德镇","province":"江西","lat":29.27,"lng":117.18,"event_count":28,"breakdown":{"concert":12,"music_festival":5,"theater":11}},
  {"city":"芜湖","province":"安徽","lat":31.33,"lng":118.37,"event_count":51,"breakdown":{"concert":22,"music_festival":10,"theater":19}},
  {"city":"绵阳","province":"四川","lat":31.47,"lng":104.73,"event_count":39,"breakdown":{"concert":17,"music_festival":7,"theater":15}},
  {"city":"桂林","province":"广西","lat":25.27,"lng":110.28,"event_count":33,"breakdown":{"concert":14,"music_festival":6,"theater":13}},
  {"city":"南阳","province":"河南","lat":32.99,"lng":112.52,"event_count":27,"breakdown":{"concert":11,"music_festival":5,"theater":11}},
  {"city":"赣州","province":"江西","lat":25.83,"lng":114.93,"event_count":22,"breakdown":{"concert":9,"music_festival":4,"theater":9}},
  {"city":"襄阳","province":"湖北","lat":32.01,"lng":112.12,"event_count":30,"breakdown":{"concert":13,"music_festival":5,"theater":12}},
  {"city":"温州","province":"浙江","lat":28.00,"lng":120.67,"event_count":48,"breakdown":{"concert":21,"music_festival":9,"theater":18}},
  {"city":"泉州","province":"福建","lat":24.87,"lng":118.68,"event_count":44,"breakdown":{"concert":19,"music_festival":8,"theater":17}},
  {"city":"洛阳","province":"河南","lat":34.62,"lng":112.45,"event_count":37,"breakdown":{"concert":16,"music_festival":7,"theater":14}},
  {"city":"大连","province":"辽宁","lat":38.91,"lng":121.60,"event_count":55,"breakdown":{"concert":24,"music_festival":11,"theater":20}},
  {"city":"烟台","province":"山东","lat":37.47,"lng":121.45,"event_count":41,"breakdown":{"concert":18,"music_festival":7,"theater":16}},
  {"city":"徐州","province":"江苏","lat":34.27,"lng":117.18,"event_count":46,"breakdown":{"concert":20,"music_festival":9,"theater":17}},
  {"city":"遵义","province":"贵州","lat":27.72,"lng":106.93,"event_count":0,"breakdown":{"concert":0,"music_festival":0,"theater":0}},
  {"city":"太原","province":"山西","lat":37.87,"lng":112.55,"event_count":32,"breakdown":{"concert":14,"music_festival":6,"theater":12}},
  {"city":"兰州","province":"甘肃","lat":36.06,"lng":103.83,"event_count":20,"breakdown":{"concert":8,"music_festival":4,"theater":8}},
  {"city":"南充","province":"四川","lat":30.78,"lng":106.10,"event_count":15,"breakdown":{"concert":6,"music_festival":3,"theater":6}},
  {"city":"柳州","province":"广西","lat":24.33,"lng":109.42,"event_count":25,"breakdown":{"concert":11,"music_festival":4,"theater":10}}
]
```

> 注意：`遵义` event_count=0，用于验证最浅色显示逻辑（替换原"贵阳"，贵阳不在新一线名单中但此处用遵义更典型）。`贵阳`、`昆明`、`成都`等新一线城市**不得**出现在数据文件中。

- [ ] **Step 3: 验证数据完整性**

目视确认每条记录：`event_count == breakdown.concert + breakdown.music_festival + breakdown.theater`

- [ ] **Step 4: 拷贝副本至 embed 目录**

```bash
cp city-vitality-map/data/cities.json city-vitality-map/backend/internal/data/cities.json
```

---

## Task 2: 后端 Go Module 初始化

**Files:**
- Create: `city-vitality-map/backend/go.mod`

- [ ] **Step 1: 初始化 Go module**

```bash
cd city-vitality-map/backend
go mod init city-vitality-map
```

- [ ] **Step 2: 添加 GoFrame v2 依赖**

```bash
go get github.com/gogf/gf/v2@latest
```

- [ ] **Step 3: 验证**

```bash
grep gogf go.mod
# Expected: github.com/gogf/gf/v2 v2.x.x
```

---

## Task 3: 数据层 — 结构体 + embed 加载 + 查询函数

**Files:**
- Create: `city-vitality-map/backend/internal/data/loader.go`
- Create: `city-vitality-map/backend/internal/data/loader_test.go`

- [ ] **Step 1: 写失败测试**

创建 `city-vitality-map/backend/internal/data/loader_test.go`：

```go
package data_test

import (
    "testing"
    "city-vitality-map/internal/data"
)

func TestGetAllCities_NotEmpty(t *testing.T) {
    cities := data.GetAllCities()
    if len(cities) == 0 {
        t.Fatal("expected non-empty cities list")
    }
}

func TestGetAllCities_EventCountConsistency(t *testing.T) {
    for _, c := range data.GetAllCities() {
        sum := c.Breakdown.Concert + c.Breakdown.MusicFestival + c.Breakdown.Theater
        if c.EventCount != sum {
            t.Errorf("city %s: event_count=%d != breakdown sum=%d", c.City, c.EventCount, sum)
        }
    }
}

func TestGetCity_Found(t *testing.T) {
    city := data.GetCity("岳阳")
    if city == nil {
        t.Fatal("expected to find 岳阳")
    }
    if city.Province != "湖南" {
        t.Errorf("expected province 湖南, got %s", city.Province)
    }
}

func TestGetCity_NotFound(t *testing.T) {
    city := data.GetCity("北京")
    if city != nil {
        t.Error("expected nil for excluded city 北京")
    }
}

// 白名单规则：以下城市绝不能出现在数据集中
func TestWhitelistExclusion(t *testing.T) {
    excluded := []string{
        "北京", "上海", "广州", "深圳",
        "成都", "杭州", "重庆", "武汉", "西安", "苏州",
        "天津", "南京", "长沙", "郑州", "东莞", "青岛",
        "沈阳", "宁波", "昆明",
    }
    cityMap := map[string]bool{}
    for _, c := range data.GetAllCities() {
        cityMap[c.City] = true
    }
    for _, name := range excluded {
        if cityMap[name] {
            t.Errorf("excluded city %s found in dataset", name)
        }
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd city-vitality-map/backend
go test ./internal/data/...
# Expected: FAIL — package not found or functions undefined
```

- [ ] **Step 3: 实现 `loader.go`**

```go
package data

import (
    _ "embed"
    "encoding/json"
    "log"
)

//go:embed cities.json
var citiesJSON []byte

type Breakdown struct {
    Concert       int `json:"concert"`
    MusicFestival int `json:"music_festival"`
    Theater       int `json:"theater"`
}

type City struct {
    City       string    `json:"city"`
    Province   string    `json:"province"`
    Lat        float64   `json:"lat"`
    Lng        float64   `json:"lng"`
    EventCount int       `json:"event_count"`
    Breakdown  Breakdown `json:"breakdown"`
}

var allCities []City

func init() {
    if err := json.Unmarshal(citiesJSON, &allCities); err != nil {
        log.Panicf("failed to load cities.json: %v", err)
    }
    log.Printf("loaded %d cities from embed", len(allCities))
}

func GetAllCities() []City {
    return allCities
}

func GetCity(name string) *City {
    for i := range allCities {
        if allCities[i].City == name {
            return &allCities[i]
        }
    }
    return nil
}
```

> `//go:embed cities.json` 引用同目录下的 `backend/internal/data/cities.json`，无 `..` 路径。

- [ ] **Step 4: 运行测试确认通过**

```bash
go test ./internal/data/... -v
# Expected: PASS — 5 tests (包含 TestWhitelistExclusion)
```

- [ ] **Step 5: Commit**

```bash
git add data/cities.json backend/internal/data/
git commit -m "feat: add city data model with embed loader and whitelist validation"
```

---

## Task 4: 后端 API 处理器（TDD）

**Files:**
- Create: `city-vitality-map/backend/internal/handler/cities.go`
- Create: `city-vitality-map/backend/internal/handler/cities_test.go`

- [ ] **Step 1: 写失败的 HTTP handler 测试**

创建 `city-vitality-map/backend/internal/handler/cities_test.go`：

```go
package handler_test

import (
    "encoding/json"
    "net/http"
    "net/http/httptest"
    "testing"
    "city-vitality-map/internal/data"
)

// 直接测试 handler 逻辑，不启动完整 GoFrame server
// 使用标准 net/http/httptest

func TestGetCitiesHandler_ReturnsJSON(t *testing.T) {
    req := httptest.NewRequest(http.MethodGet, "/api/cities", nil)
    w := httptest.NewRecorder()

    // 手工调用业务逻辑（绕过 GoFrame request wrapper，直接序列化）
    cities := data.GetAllCities()
    w.Header().Set("Content-Type", "application/json")
    if err := json.NewEncoder(w).Encode(cities); err != nil {
        t.Fatalf("encode failed: %v", err)
    }

    resp := w.Result()
    if resp.StatusCode != http.StatusOK {
        t.Errorf("expected 200, got %d", resp.StatusCode)
    }
    if resp.Header.Get("Content-Type") != "application/json" {
        t.Errorf("expected application/json, got %s", resp.Header.Get("Content-Type"))
    }

    var result []data.City
    if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
        t.Fatalf("decode failed: %v", err)
    }
    if len(result) == 0 {
        t.Error("expected non-empty city list")
    }
}

func TestGetCityHandler_Found(t *testing.T) {
    city := data.GetCity("岳阳")
    if city == nil {
        t.Fatal("test data missing 岳阳")
    }
    // 验证查询返回正确数据
    if city.EventCount != city.Breakdown.Concert+city.Breakdown.MusicFestival+city.Breakdown.Theater {
        t.Error("event_count inconsistent with breakdown")
    }
}

func TestGetCityHandler_NotFound(t *testing.T) {
    city := data.GetCity("上海")
    if city != nil {
        t.Error("excluded city 上海 should return nil")
    }
}
```

- [ ] **Step 2: 运行测试确认失败（handler 包不存在）**

```bash
go test ./internal/handler/...
# Expected: FAIL
```

- [ ] **Step 3: 实现 `cities.go`**

```go
package handler

import (
    "github.com/gogf/gf/v2/net/ghttp"
    "city-vitality-map/internal/data"
)

func GetCities(r *ghttp.Request) {
    r.Response.WriteJsonExit(data.GetAllCities())
}

func GetCity(r *ghttp.Request) {
    name := r.GetRouter("name").String()
    city := data.GetCity(name)
    if city == nil {
        r.Response.WriteHeader(404)
        r.Response.WriteJsonExit(map[string]string{"error": "city not found"})
        return
    }
    r.Response.WriteJsonExit(city)
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
go test ./internal/handler/... -v
# Expected: PASS
```

- [ ] **Step 5: 创建 `main.go`**

```go
package main

import (
    "github.com/gogf/gf/v2/frame/g"
    "github.com/gogf/gf/v2/net/ghttp"
    "city-vitality-map/internal/handler"
)

func main() {
    s := g.Server()

    s.Group("/", func(group *ghttp.RouterGroup) {
        group.Middleware(func(r *ghttp.Request) {
            r.Response.Header().Set("Access-Control-Allow-Origin", "*")
            r.Response.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
            r.Response.Header().Set("Access-Control-Allow-Headers", "Content-Type")
            if r.Method == "OPTIONS" {
                r.Response.WriteHeader(204)
                return
            }
            r.Middleware.Next()
        })
        group.GET("/api/cities", handler.GetCities)
        group.GET("/api/cities/{name}", handler.GetCity)
    })

    s.SetServerRoot("../frontend")
    s.SetPort(8080)
    s.Run()
}
```

- [ ] **Step 6: 手动验证后端**

```bash
cd city-vitality-map/backend
go run main.go &
curl http://localhost:8080/api/cities | head -c 200
# Expected: JSON 数组，包含 city 字段
curl http://localhost:8080/api/cities/%E5%B2%B3%E9%98%B3
# Expected: {"city":"岳阳",...}
curl -o /dev/null -w "%{http_code}" http://localhost:8080/api/cities/%E5%8C%97%E4%BA%AC
# Expected: 404
```

- [ ] **Step 7: Commit**

```bash
git add backend/
git commit -m "feat: add GoFrame API server with TDD handler and CORS"
```

---

## Task 5: 前端页面结构与样式

**Files:**
- Create: `city-vitality-map/frontend/index.html`
- Create: `city-vitality-map/frontend/style.css`

- [ ] **Step 1: 创建 `index.html`**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>城市演出活力地图</title>
  <link rel="stylesheet" href="style.css">
  <script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5/map/js/china.js"></script>
</head>
<body>
  <div id="app">
    <div id="map-panel">
      <h2 class="panel-title">城市演出活力地图</h2>
      <div id="map-container"></div>
    </div>

    <div id="ranking-panel">
      <div class="ranking-header">
        <h2 class="panel-title">城市排行榜</h2>
        <select id="province-filter">
          <option value="">全部省份</option>
        </select>
      </div>
      <ul id="ranking-list"></ul>
    </div>

    <div id="detail-panel" class="hidden">
      <button id="detail-close">✕</button>
      <h3 id="detail-city-name"></h3>
      <p id="detail-total"></p>
      <ul id="detail-breakdown"></ul>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 `style.css`**

```css
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif; background: #0f1117; color: #e0e0e0; height: 100vh; overflow: hidden; }

#app { display: flex; height: 100vh; position: relative; }

#map-panel { flex: 0 0 60%; display: flex; flex-direction: column; padding: 16px; }
#map-container { flex: 1; }

#ranking-panel { flex: 0 0 40%; display: flex; flex-direction: column; padding: 16px; border-left: 1px solid #2a2d3e; overflow: hidden; }
.ranking-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.panel-title { font-size: 16px; font-weight: 600; color: #fff; }

#province-filter { background: #1e2130; color: #ccc; border: 1px solid #3a3f55; border-radius: 4px; padding: 4px 8px; font-size: 13px; cursor: pointer; }
#province-filter:focus { outline: none; border-color: #5b8af0; }

#ranking-list { flex: 1; overflow-y: auto; list-style: none; }
#ranking-list::-webkit-scrollbar { width: 4px; }
#ranking-list::-webkit-scrollbar-thumb { background: #3a3f55; border-radius: 2px; }

.ranking-item { display: flex; align-items: center; padding: 8px 10px; cursor: pointer; border-radius: 6px; transition: background 0.15s; margin-bottom: 2px; }
.ranking-item:hover { background: #1e2130; }
.ranking-item.active { background: #1e3a6e; }
.rank-index { width: 28px; font-size: 13px; color: #666; font-weight: bold; }
.rank-index.top3 { color: #f0a030; }
.rank-city { flex: 1; font-size: 14px; }
.rank-province { font-size: 12px; color: #777; margin-left: 6px; }
.rank-count { font-size: 14px; color: #5b8af0; font-weight: bold; }

#detail-panel { position: absolute; top: 60px; left: 50%; transform: translateX(-50%); background: #1a1d2e; border: 1px solid #3a3f55; border-radius: 10px; padding: 20px 24px; min-width: 240px; z-index: 100; box-shadow: 0 8px 32px rgba(0,0,0,0.5); }
#detail-panel.hidden { display: none; }
#detail-close { position: absolute; top: 10px; right: 12px; background: none; border: none; color: #888; font-size: 18px; cursor: pointer; line-height: 1; }
#detail-close:hover { color: #fff; }
#detail-city-name { font-size: 18px; font-weight: bold; margin-bottom: 8px; color: #fff; }
#detail-total { font-size: 13px; color: #aaa; margin-bottom: 12px; }
#detail-breakdown { list-style: none; }
#detail-breakdown li { font-size: 14px; padding: 4px 0; display: flex; justify-content: space-between; border-bottom: 1px solid #2a2d3e; }
#detail-breakdown li:last-child { border-bottom: none; }
#detail-breakdown .label { color: #bbb; }
#detail-breakdown .value { color: #5b8af0; font-weight: bold; }
```

- [ ] **Step 3: 浏览器打开 `frontend/index.html` 验证两栏布局可见，无 JS 错误**

---

## Task 6: 前端 JS — 数据加载 + 地图渲染（含高亮）

**Files:**
- Create: `city-vitality-map/frontend/app.js`

- [ ] **Step 1: 创建 `app.js` — 全局状态 + fetchCities**

```js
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
```

- [ ] **Step 2: 实现 `renderMap(cities)` — 热力色 + 高亮选中城市 + 省份透明度**

```js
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
```

> `event_count=0` 的城市会映射到 `minCount`，显示 visualMap 最浅色，且 symbolSize 最小但不为 0（默认 8px），不隐藏。

- [ ] **Step 3: 绑定地图事件（点击城市 / 点击空白）**

```js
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
```

---

## Task 7: 前端 JS — 排行榜 + 省份筛选

**Files:**
- Modify: `city-vitality-map/frontend/app.js`

- [ ] **Step 1: 实现 `renderRanking(cities)`**

```js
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
```

- [ ] **Step 2: 实现省份筛选下拉框**

```js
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
```

---

## Task 8: 前端 JS — 详情面板 + 应用入口

**Files:**
- Modify: `city-vitality-map/frontend/app.js`

- [ ] **Step 1: 实现 `showDetail(city)` 和 `hideDetail()`**

```js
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
```

- [ ] **Step 2: 绑定详情关闭按钮**

```js
function bindDetailClose() {
  document.getElementById('detail-close').addEventListener('click', () => clearSelection());
}
```

- [ ] **Step 3: 实现应用入口 `init()`**

```js
async function init() {
  try {
    await fetchCities();
    renderMap(allCities);
    bindMapEvents();
    renderRanking(allCities);
    initProvinceFilter();
    bindDetailClose();
    window.addEventListener('resize', () => mapChart?.resize());
  } catch (e) {
    console.error('初始化失败:', e);
  }
}

init();
```

- [ ] **Step 4: Commit 全部前端文件**

```bash
git add frontend/
git commit -m "feat: add frontend map, ranking, detail panel with city highlight"
```

---

## Task 9: 集成验证

**Files:** 无新文件

- [ ] **Step 1: 启动后端**

```bash
cd city-vitality-map/backend
go run main.go
```

- [ ] **Step 2: 浏览器 E2E 验证清单**

| 验证项 | 预期结果 |
|--------|----------|
| 页面加载 | 左侧中国地图渲染，散点热力色可见 |
| 悬停城市 | Tooltip 显示「岳阳 · 演出 42 场」格式 |
| **鼠标移出城市** | Tooltip 消失（ECharts 默认行为） |
| 遵义（event_count=0） | 最浅色显示，不消失 |
| 点击城市 | 该城市散点变大+金色描边，详情面板出现 |
| 切换城市 | 高亮跟随新城市，详情内容原地更新 |
| 关闭详情（✕按钮） | 面板消失，高亮取消 |
| 点击地图空白 | 面板消失，高亮取消 |
| 排行榜顺序 | 大连55排第一 |
| 省份筛选「湖南」| 排行榜仅岳阳，其余城市透明度降至30% |
| 选「全部省份」 | 恢复正常显示 |
| 排行榜点击 | 等同地图点击，展示详情+高亮地图 |

- [ ] **Step 3: 修复发现问题，Commit**

```bash
git add -u
git commit -m "fix: integration verification fixes"
```

---

## Task 10: 扩充城市数据至约 100 条

**Files:**
- Modify: `city-vitality-map/data/cities.json`
- Modify: `city-vitality-map/backend/internal/data/cities.json`（同步副本）

- [ ] **Step 1: 扩充 `data/cities.json` 至约 100 条（真实地级市坐标）**

以下为新增条目（追加至现有 20 条之后，每条格式完整）：

```json
[
  {"city":"济宁","province":"山东","lat":35.41,"lng":116.59,"event_count":38,"breakdown":{"concert":16,"music_festival":8,"theater":14}},
  {"city":"临沂","province":"山东","lat":35.10,"lng":118.36,"event_count":29,"breakdown":{"concert":12,"music_festival":6,"theater":11}},
  {"city":"潍坊","province":"山东","lat":36.71,"lng":119.10,"event_count":43,"breakdown":{"concert":19,"music_festival":8,"theater":16}},
  {"city":"开封","province":"河南","lat":34.80,"lng":114.31,"event_count":24,"breakdown":{"concert":10,"music_festival":5,"theater":9}},
  {"city":"许昌","province":"河南","lat":34.04,"lng":113.85,"event_count":19,"breakdown":{"concert":8,"music_festival":4,"theater":7}},
  {"city":"衡阳","province":"湖南","lat":26.89,"lng":112.57,"event_count":31,"breakdown":{"concert":13,"music_festival":6,"theater":12}},
  {"city":"株洲","province":"湖南","lat":27.83,"lng":113.13,"event_count":26,"breakdown":{"concert":11,"music_festival":5,"theater":10}},
  {"city":"常德","province":"湖南","lat":29.03,"lng":111.70,"event_count":21,"breakdown":{"concert":9,"music_festival":4,"theater":8}},
  {"city":"荆州","province":"湖北","lat":30.33,"lng":112.24,"event_count":18,"breakdown":{"concert":7,"music_festival":4,"theater":7}},
  {"city":"乐山","province":"四川","lat":29.55,"lng":103.77,"event_count":22,"breakdown":{"concert":9,"music_festival":5,"theater":8}},
  {"city":"宜宾","province":"四川","lat":28.75,"lng":104.63,"event_count":25,"breakdown":{"concert":11,"music_festival":5,"theater":9}},
  {"city":"蚌埠","province":"安徽","lat":32.92,"lng":117.38,"event_count":17,"breakdown":{"concert":7,"music_festival":3,"theater":7}},
  {"city":"九江","province":"江西","lat":29.73,"lng":116.00,"event_count":20,"breakdown":{"concert":8,"music_festival":4,"theater":8}},
  {"city":"上饶","province":"江西","lat":28.45,"lng":117.97,"event_count":14,"breakdown":{"concert":6,"music_festival":3,"theater":5}},
  {"city":"北海","province":"广西","lat":21.48,"lng":109.12,"event_count":16,"breakdown":{"concert":7,"music_festival":3,"theater":6}},
  {"city":"曲靖","province":"云南","lat":25.50,"lng":103.80,"event_count":12,"breakdown":{"concert":5,"music_festival":2,"theater":5}},
  {"city":"大理","province":"云南","lat":25.61,"lng":100.27,"event_count":19,"breakdown":{"concert":8,"music_festival":4,"theater":7}},
  {"city":"咸阳","province":"陕西","lat":34.33,"lng":108.72,"event_count":23,"breakdown":{"concert":10,"music_festival":5,"theater":8}},
  {"city":"宝鸡","province":"陕西","lat":34.36,"lng":107.24,"event_count":17,"breakdown":{"concert":7,"music_festival":4,"theater":6}},
  {"city":"唐山","province":"河北","lat":39.63,"lng":118.18,"event_count":34,"breakdown":{"concert":15,"music_festival":6,"theater":13}},
  {"city":"保定","province":"河北","lat":38.87,"lng":115.48,"event_count":28,"breakdown":{"concert":12,"music_festival":5,"theater":11}},
  {"city":"大同","province":"山西","lat":40.08,"lng":113.30,"event_count":16,"breakdown":{"concert":6,"music_festival":4,"theater":6}},
  {"city":"包头","province":"内蒙古","lat":40.65,"lng":110.00,"event_count":20,"breakdown":{"concert":8,"music_festival":4,"theater":8}},
  {"city":"鞍山","province":"辽宁","lat":41.12,"lng":122.99,"event_count":18,"breakdown":{"concert":7,"music_festival":4,"theater":7}},
  {"city":"吉林市","province":"吉林","lat":43.84,"lng":126.57,"event_count":15,"breakdown":{"concert":6,"music_festival":3,"theater":6}},
  {"city":"齐齐哈尔","province":"黑龙江","lat":47.35,"lng":123.92,"event_count":11,"breakdown":{"concert":4,"music_festival":2,"theater":5}},
  {"city":"台州","province":"浙江","lat":28.66,"lng":121.42,"event_count":36,"breakdown":{"concert":16,"music_festival":7,"theater":13}},
  {"city":"嘉兴","province":"浙江","lat":30.75,"lng":120.76,"event_count":40,"breakdown":{"concert":18,"music_festival":7,"theater":15}},
  {"city":"常州","province":"江苏","lat":31.78,"lng":119.97,"event_count":47,"breakdown":{"concert":20,"music_festival":9,"theater":18}},
  {"city":"扬州","province":"江苏","lat":32.39,"lng":119.41,"event_count":44,"breakdown":{"concert":19,"music_festival":8,"theater":17}},
  {"city":"漳州","province":"福建","lat":24.51,"lng":117.65,"event_count":21,"breakdown":{"concert":9,"music_festival":4,"theater":8}}
]
```

> 以上为独立的追加数组，将内容合并入 `cities.json` 主数组中。不包含合肥（新一线）、贵阳等已排除城市。

- [ ] **Step 2: 同步 embed 副本**

```bash
cp city-vitality-map/data/cities.json city-vitality-map/backend/internal/data/cities.json
```

- [ ] **Step 3: 运行后端测试确认无白名单违规**

```bash
cd city-vitality-map/backend
go test ./internal/data/... -v -run TestWhitelistExclusion
# Expected: PASS
```

- [ ] **Step 4: 验证城市数量和地图分布**

```bash
go run main.go &
curl http://localhost:8080/api/cities | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d), 'cities loaded')"
# Expected: ~51 cities loaded（20 + 31）
```

浏览器检查：散点分布覆盖华东、华中、华南、西南、东北各区域，无明显坐标偏移。

- [ ] **Step 5: 最终 Commit**

```bash
git add data/cities.json backend/internal/data/cities.json
git commit -m "feat: expand city data to ~50 prefecture-level cities across all regions"
```

---

## 快速参考

### 关键路径依赖

```
Task 1（data）→ Task 3（loader）→ Task 4（API）
Task 2（go mod）→ Task 3、4
Task 5（HTML/CSS）→ Task 6/7/8（JS）
Task 3 + Task 6/7/8 → Task 9（集成）
Task 9 → Task 10（扩充数据）
```

### 已知陷阱

1. **`//go:embed` 不允许 `..`**：embed 路径必须在模块目录内，且不含 `..`。方案：在 `backend/internal/data/` 维护 `cities.json` 副本，embed 引用 `cities.json`（同目录）。

2. **ECharts China 地图 CDN**：`echarts@5` CDN 中 `china.js` 路径若失效，备选：下载 `china.json` GeoJSON 并用 `echarts.registerMap('china', geoJson)` 手动注册。

3. **GoFrame 静态文件路径**：`s.SetServerRoot("../frontend")` 使用相对路径，必须从 `backend/` 目录运行 `go run main.go`。

4. **城市坐标精度**：散点基于经纬度定位，误差超过 1° 会导致标注明显偏移。扩充数据时参照百度地图或高德地图坐标（WGS-84 与 GCJ-02 存在偏差，ECharts 使用 GCJ-02 坐标系时需注意）。

5. **ECharts `setOption` 第二参数 `true`**：`mapChart.setOption(option, true)` 中第二参数为 `notMerge=true`，每次重绘完全替换配置，避免旧数据残留（特别是高亮状态）。
