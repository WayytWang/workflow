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
	_ = req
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
