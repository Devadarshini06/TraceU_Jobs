package domain

import "time"

// CandidatePortalUser represents a candidate portal login account in MySQL.
type CandidatePortalUser struct {
	ID           uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Name         string    `gorm:"column:name;size:100;not null" json:"name"`
	Email        string    `gorm:"column:email;size:150;unique;not null" json:"email"`
	PasswordHash string    `gorm:"column:password_hash;size:255;not null" json:"-"`
	Phone        string    `gorm:"column:phone;size:30" json:"phone"`
	Location     string    `gorm:"column:location;size:120" json:"location"`
	Role         string    `gorm:"column:role;size:80;default:Candidate;not null" json:"role"`
	AvatarURL    string    `gorm:"column:avatar_url;size:255" json:"avatar_url"`
	Provider     string    `gorm:"column:provider;size:30;default:local;not null" json:"provider"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (CandidatePortalUser) TableName() string {
	return "candidate_users"
}

