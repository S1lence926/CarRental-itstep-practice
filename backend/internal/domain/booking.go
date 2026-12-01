package domain

import "time"

type BookingStatus string

const (
	BookingPending   BookingStatus = "pending"
	BookingConfirmed BookingStatus = "confirmed"
	BookingActive    BookingStatus = "active"
	BookingCompleted BookingStatus = "completed"
	BookingCancelled BookingStatus = "cancelled"
)

type BookingInput struct {
	CarID     int64
	UserID    int64
	StartDate time.Time
	EndDate   time.Time
	Extras    BookingExtras
}

type BookingExtras struct {
	ChildSeat bool `json:"childSeat"`
	GPS       bool `json:"gps"`
	Insurance bool `json:"insurance"`
	FullTank  bool `json:"fullTank"`
}

type Booking struct {
	ID        int64         `json:"id"`
	CarID     int64         `json:"carId"`
	UserID    int64         `json:"userId"`
	StartDate time.Time     `json:"startDate"`
	EndDate   time.Time     `json:"endDate"`
	Total     int64         `json:"total"`
	Status    BookingStatus `json:"status"`
	Extras    BookingExtras `json:"extras"`
}
