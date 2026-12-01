package service

import (
	"errors"
	"time"

	"carrental/backend/internal/domain"
)

var (
	ErrInvalidDateRange = errors.New("end date must be on or after start date")
	ErrDateOverlap      = errors.New("the car is already booked for the selected dates")
)

func RentalDays(start, end time.Time) int {
	start = time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, time.UTC)
	end = time.Date(end.Year(), end.Month(), end.Day(), 0, 0, 0, 0, time.UTC)
	if end.Before(start) {
		return 0
	}
	return int(end.Sub(start)/(24*time.Hour)) + 1
}

func CalculatePrice(pricePerDay int64, start, end time.Time, extras domain.BookingExtras) (int64, error) {
	days := RentalDays(start, end)
	if days == 0 {
		return 0, ErrInvalidDateRange
	}

	total := pricePerDay * int64(days)
	if extras.ChildSeat {
		total += 1500
	}
	if extras.GPS {
		total += 1000
	}
	if extras.Insurance {
		total += 2500
	}
	if extras.FullTank {
		total += 2000
	}
	return total, nil
}

func DatesOverlap(startA, endA, startB, endB time.Time) bool {
	return !startA.After(endB) && !endA.Before(startB)
}
