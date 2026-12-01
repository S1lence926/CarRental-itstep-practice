package domain

type Car struct {
	ID           int64    `json:"id"`
	Brand        string   `json:"brand"`
	Model        string   `json:"model"`
	CarClass     string   `json:"carClass"`
	Year         int      `json:"year"`
	Transmission string   `json:"transmission"`
	Fuel         string   `json:"fuel"`
	Seats        int      `json:"seats"`
	PricePerDay  int64    `json:"pricePerDay"`
	Rating       float64  `json:"rating"`
	ReviewCount  int      `json:"reviewCount"`
	Available    bool     `json:"available"`
	Description  string   `json:"description"`
	Images       []string `json:"images"`
	Features     []string `json:"features"`
}
