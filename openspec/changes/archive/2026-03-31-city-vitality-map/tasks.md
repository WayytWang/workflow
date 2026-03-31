## 1. 项目初始化

- [x] 1.1 创建项目目录结构：`city-vitality-map/`，包含 `backend/`、`frontend/`、`data/` 子目录
- [x] 1.2 在 `backend/` 初始化 Go module（`go mod init city-vitality-map`），添加 GoFrame v2 依赖
- [x] 1.3 创建 `data/cities.json`，填入约 20 条典型地级市模拟数据（含岳阳、宜昌、景德镇、芜湖等），字段包含 `city`、`province`、`lat`、`lng`、`event_count`、`breakdown`

## 2. 后端：数据层

- [x] 2.1 创建 `backend/internal/data/loader.go`：使用 Go `embed` 将 `data/cities.json` 内嵌进二进制，启动时加载至内存，加载失败时 panic 并输出错误日志
- [x] 2.2 定义 `City` 结构体（含所有 JSON 字段）和 `Breakdown` 子结构体，确保 `event_count` 与 breakdown 三类之和一致
- [x] 2.3 实现按城市名查询函数，城市不存在时返回 nil

## 3. 后端：API 层

- [x] 3.1 创建 `backend/main.go`：初始化 GoFrame v2 Server，监听 `:8080`，注册路由
- [x] 3.2 实现 `GET /api/cities` 处理器：返回所有城市列表，Content-Type `application/json`
- [x] 3.3 实现 `GET /api/cities/:name` 处理器：城市存在返回 HTTP 200，不存在返回 HTTP 404
- [x] 3.4 配置 CORS 中间件：响应头包含 `Access-Control-Allow-Origin: *`
- [x] 3.5 手动验证：`go run .` 启动，`curl http://localhost:8080/api/cities` 返回正确 JSON

## 4. 前端：页面结构

- [x] 4.1 创建 `frontend/index.html`：引入 ECharts CDN（含中国地图 GeoJSON），定义左侧地图容器、右侧排行榜容器、详情面板容器的基础 HTML 结构
- [x] 4.2 创建 `frontend/style.css`：左右分栏布局（地图 60% / 排行榜 40%），详情面板绝对定位浮层样式，省份筛选下拉框样式
- [x] 4.3 创建 `frontend/app.js`：定义全局状态变量（`allCities`、`selectedCity`、`selectedProvince`），实现 `fetchCities()` 从 `/api/cities` 加载数据

## 5. 前端：地图可视化

- [x] 5.1 在 `app.js` 中实现 `renderMap(cities)`：初始化 ECharts 中国地图，按 `event_count` 映射热力色（浅→深），颜色区间根据数据 min/max 自动计算，`event_count` 为 0 的城市显示最浅色
- [x] 5.2 实现悬停 tooltip：格式为「城市名 · 演出 N 场」
- [x] 5.3 实现点击城市事件：高亮该城市标注，调用 `showDetail(city)` 展示详情面板
- [x] 5.4 实现点击地图空白区域：取消高亮，关闭详情面板

## 6. 前端：排行榜视图

- [x] 6.1 实现 `renderRanking(cities)`：按 `event_count` 降序渲染城市列表
- [x] 6.2 实现省份筛选下拉框：从已加载数据提取所有省份，选择省份后过滤排行榜并更新地图（非选中省份城市透明度降至 30%），选择「全部」恢复正常显示
- [x] 6.3 实现排行榜条目点击：等同于点击地图城市，展示详情面板并高亮地图对应城市

## 7. 前端：详情面板

- [x] 7.1 实现 `showDetail(city)`：展示城市名、演出总数、演唱会 / 音乐节 / 话剧分类数量，数据直接从 `allCities` 内存读取，不发起额外网络请求
- [x] 7.2 实现切换城市时详情面板内容原地更新（不关闭重新打开）
- [x] 7.3 实现详情面板关闭按钮，点击后隐藏面板并取消地图高亮

## 8. 集成验证

- [x] 8.1 后端 serve 前端静态文件（GoFrame 配置静态文件目录），浏览器直接访问 `http://localhost:8080` 打开页面
- [x] 8.2 端到端验证：页面加载 → 地图渲染热力色 → 悬停显示 tooltip → 点击城市显示详情 → 省份筛选联动 → 排行榜点击联动
- [x] 8.3 扩充 `data/cities.json` 至约 100 条真实地级市数据（含坐标），验证地图标注位置准确
