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
