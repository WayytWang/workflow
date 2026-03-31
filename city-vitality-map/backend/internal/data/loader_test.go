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
