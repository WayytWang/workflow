# Capability: city-map-visualization

## Purpose

在中国地图上可视化展示目标地级市的演出活动热力分布，支持城市悬停预览、点击触发详情及省份筛选联动。

## Requirements

### Requirement: 中国地图渲染
系统 SHALL 渲染一张中国地图，在地图上标注所有目标地级市（约 100-150 个），以热力色（浅→深）反映各城市的 `event_count`，颜色区间根据数据最大/最小值自动计算。

#### Scenario: 地图初始加载
- **WHEN** 用户打开页面
- **THEN** 系统加载城市数据并在中国地图上渲染各城市热力色标注，颜色深浅与 `event_count` 成正比

#### Scenario: 无数据城市
- **WHEN** 某城市 `event_count` 为 0
- **THEN** 该城市以最浅色显示，不隐藏该城市标注

### Requirement: 城市悬停预览
系统 SHALL 在用户鼠标悬停于城市标注时，显示包含城市名和演出总数的 tooltip。

#### Scenario: 悬停显示 tooltip
- **WHEN** 用户将鼠标移至地图上某城市标注
- **THEN** 系统显示 tooltip，内容为"城市名 · 演出 N 场"格式

#### Scenario: 移出隐藏 tooltip
- **WHEN** 用户将鼠标移出城市标注区域
- **THEN** tooltip 消失

### Requirement: 城市点击触发详情
系统 SHALL 在用户点击地图城市标注时，触发城市详情展示（由 city-event-detail capability 处理），并高亮该城市标注。

#### Scenario: 点击城市
- **WHEN** 用户点击地图上某城市标注
- **THEN** 该城市标注高亮显示，同时触发城市详情展示

#### Scenario: 点击空白区域
- **WHEN** 用户点击地图空白区域
- **THEN** 取消当前高亮，关闭已展开的详情面板

### Requirement: 省份筛选联动
系统 SHALL 支持按省份筛选，筛选后地图仅高亮该省份城市，其余城市降低不透明度。

#### Scenario: 选择省份筛选
- **WHEN** 用户在省份筛选器中选择某省份
- **THEN** 地图上仅该省份的城市标注保持正常显示，其余城市标注透明度降低至 30%

#### Scenario: 清除省份筛选
- **WHEN** 用户选择"全部省份"选项
- **THEN** 所有城市标注恢复正常显示
