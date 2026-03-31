# Capability: event-data-aggregation

## Purpose

定义城市演出数据的结构、分类统计规则及后端接口，为前端地图和排行榜提供数据支撑。

## Requirements

### Requirement: 城市演出数据结构
系统 SHALL 为每个目标城市维护一条数据记录，包含城市名、省份、坐标、演出总数及分类明细。

#### Scenario: 完整数据记录
- **WHEN** 系统加载城市数据
- **THEN** 每条记录 SHALL 包含 `city`（城市名）、`province`（省份）、`lat`、`lng`（坐标）、`event_count`（总数）、`breakdown`（分类明细：concert/music_festival/theater）字段

#### Scenario: 数据缺失字段
- **WHEN** 某城市缺少 `breakdown` 中的某个分类
- **THEN** 该分类默认值为 0，不影响数据加载

### Requirement: 演出分类统计
系统 SHALL 将演出活动划分为三个类别：演唱会（concert）、音乐节（music_festival）、话剧/戏剧（theater），`event_count` 为三类之和。

#### Scenario: 总数与分类一致
- **WHEN** 系统返回城市数据
- **THEN** `event_count` SHALL 等于 `breakdown.concert + breakdown.music_festival + breakdown.theater`

### Requirement: 全量城市数据接口
系统 SHALL 提供 `GET /api/cities` 接口，返回所有目标城市的完整数据列表。

#### Scenario: 正常请求
- **WHEN** 客户端发送 `GET /api/cities`
- **THEN** 服务器返回 HTTP 200，body 为城市数据数组，Content-Type 为 `application/json`

#### Scenario: 跨域请求
- **WHEN** 前端从不同 origin 发送请求
- **THEN** 响应 SHALL 包含 CORS 头 `Access-Control-Allow-Origin: *`

### Requirement: 单城市详情接口
系统 SHALL 提供 `GET /api/cities/:name` 接口，按城市名返回单条记录。

#### Scenario: 城市存在
- **WHEN** 客户端请求 `/api/cities/岳阳`
- **THEN** 返回 HTTP 200 及该城市的完整数据记录

#### Scenario: 城市不存在
- **WHEN** 客户端请求一个不在白名单中的城市名
- **THEN** 返回 HTTP 404
