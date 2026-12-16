package service

import (
	"errors"
	"testing"
	"time"

	"carrental/backend/internal/domain"
)

func date(value string) time.Time {
	parsed, err := time.Parse("2006-01-02", value)
	if err != nil {
		panic(err)
	}
	return parsed
}

func TestRentalDays(t *testing.T) {
	if got := RentalDays(date("2026-12-10"), date("2026-12-12")); got != 3 {
		t.Fatalf("RentalDays() = %d, want 3", got)
	}
}

func TestDatesOverlap(t *testing.T) {
	tests := []struct {
		name string
		a    [2]string
		b    [2]string
		want bool
	}{
		{name: "no overlap", a: [2]string{"2026-12-10", "2026-12-12"}, b: [2]string{"2026-12-13", "2026-12-15"}, want: false},
		{name: "touching dates overlap", a: [2]string{"2026-12-10", "2026-12-12"}, b: [2]string{"2026-12-12", "2026-12-15"}, want: true},
		{name: "inside", a: [2]string{"2026-12-10", "2026-12-20"}, b: [2]string{"2026-12-12", "2026-12-14"}, want: true},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got := DatesOverlap(date(test.a[0]), date(test.a[1]), date(test.b[0]), date(test.b[1]))
			if got != test.want {
				t.Fatalf("DatesOverlap() = %v, want %v", got, test.want)
			}
		})
	}
}

func TestCalculatePrice(t *testing.T) {
	extras := domain.BookingExtras{GPS: true, Insurance: true}
	got, err := CalculatePrice(18000, date("2026-12-10"), date("2026-12-12"), extras)
	if err != nil {
		t.Fatal(err)
	}
	if got != 57500 {
		t.Fatalf("CalculatePrice() = %d, want 57500", got)
	}
}

func TestValidateBookingDates(t *testing.T) {
	now := date("2026-12-16")
	tests := []struct {
		name    string
		start   string
		end     string
		wantErr error
	}{
		{name: "valid", start: "2026-12-16", end: "2026-12-18"},
		{name: "starts today", start: "2026-12-16", end: "2026-12-16"},
		{name: "in the past", start: "2026-12-15", end: "2026-12-18", wantErr: ErrStartDateInPast},
		{name: "ends before start", start: "2026-12-18", end: "2026-12-17", wantErr: ErrInvalidDateRange},
		{name: "too long", start: "2026-12-16", end: "2027-02-01", wantErr: ErrRentalTooLong},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			err := ValidateBookingDates(date(test.start), date(test.end), now)
			if test.wantErr == nil && err != nil {
				t.Fatalf("ValidateBookingDates() error = %v", err)
			}
			if test.wantErr != nil && !errors.Is(err, test.wantErr) {
				t.Fatalf("ValidateBookingDates() error = %v, want %v", err, test.wantErr)
			}
		})
	}
}
