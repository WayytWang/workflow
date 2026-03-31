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
