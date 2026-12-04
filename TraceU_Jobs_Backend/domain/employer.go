package domain

import "time"

// EmployerUser represents an employer / HR portal account in MySQL.
type EmployerUser struct {
	ID           uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Name         string    `gorm:"column:name;size:100;not null" json:"name"`
	Email        string    `gorm:"column:email;size:150;unique;not null" json:"email"`
	PasswordHash string    `gorm:"column:password_hash;size:255;not null" json:"-"`
	CompanyName  string    `gorm:"column:company_name;size:150;default:TraceU Technologies;not null" json:"company_name"`
	Role         string    `gorm:"column:role;size:50;default:HR Manager;not null" json:"role"`
	AvatarURL    string    `gorm:"column:avatar_url;size:255" json:"avatar_url"`
	Provider     string    `gorm:"column:provider;size:30;default:local;not null" json:"provider"`
	ThemeMode    string    `gorm:"column:theme_mode;size:16;default:light;not null" json:"theme_mode"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
}

// TableName explicitly maps the struct to the employer_users table.
func (EmployerUser) TableName() string {
	return "employer_users"
}

// HrTodo stores actionable HR dashboard checklist items in MySQL.
type HrTodo struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Text      string    `gorm:"column:text;size:255;not null" json:"text"`
	Checked   bool      `gorm:"column:checked;default:false;not null" json:"checked"`
	Color     string    `gorm:"column:color;size:20;default:#8B5CF6;not null" json:"color"`
	TargetURL string    `gorm:"column:target_url;size:120;default:/hr/applications;not null" json:"target_url"`
	CreatedAt time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (HrTodo) TableName() string {
	return "hr_todos"
}

