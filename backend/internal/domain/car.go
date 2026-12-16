package domain

type Car struct {
	ID           int64    `json:"id"`
	Brand        string   `json:"brand" binding:"required,max=100"`
	Model        string   `json:"model" binding:"required,max=100"`
	CarClass     string   `json:"carClass" binding:"required,oneof=эконом SUV премиум электро"`
	Year         int      `json:"year" binding:"required,gte=1990,lte=2100"`
	Transmission string   `json:"transmission" binding:"required,oneof=автомат механика"`
	Fuel         string   `json:"fuel" binding:"required,oneof=бензин дизель гибрид электро"`
	Seats        int      `json:"seats" binding:"required,gte=1,lte=60"`
	PricePerDay  int64    `json:"pricePerDay" binding:"gte=0"`
	Rating       float64  `json:"rating" binding:"gte=0,lte=5"`
	ReviewCount  int      `json:"reviewCount" binding:"gte=0"`
	Available    bool     `json:"available"`
	Description  string   `json:"description" binding:"max=5000"`
	Images       []string `json:"images" binding:"max=20"`
	Features     []string `json:"features" binding:"max=100"`
}
