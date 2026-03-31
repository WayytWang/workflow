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
