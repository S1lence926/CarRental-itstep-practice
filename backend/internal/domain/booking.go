package domain

import (
	"encoding/json"
	"time"
)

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
	CarName   string        `json:"carName"`
	UserID    int64         `json:"userId"`
	StartDate time.Time     `json:"startDate"`
	EndDate   time.Time     `json:"endDate"`
	Total     int64         `json:"total"`
	Status    BookingStatus `json:"status"`
	Extras    BookingExtras `json:"extras"`
}

// MarshalJSON keeps booking dates as calendar dates instead of RFC3339
// timestamps, which is what the frontend and the SQL DATE columns use.
func (booking Booking) MarshalJSON() ([]byte, error) {
	type bookingAlias Booking
	return json.Marshal(struct {
		bookingAlias
		StartDate string `json:"startDate"`
		EndDate   string `json:"endDate"`
	}{
		bookingAlias: bookingAlias(booking),
		StartDate:    booking.StartDate.Format("2006-01-02"),
		EndDate:      booking.EndDate.Format("2006-01-02"),
	})
}

func (status BookingStatus) IsValid() bool {
	switch status {
	case BookingPending, BookingConfirmed, BookingActive, BookingCompleted, BookingCancelled:
		return true
	default:
		return false
	}
}
