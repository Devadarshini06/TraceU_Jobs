package database

import (
	"log"

	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/middleware"
)

// AutoMigrateAndSeed creates missing tables and seeds a default admin user if none exist.
func AutoMigrateAndSeed() {
	if DB == nil {
		return
	}

	err := DB.AutoMigrate(
		&domain.Employee{},
		&domain.AdminUser{},
		&domain.EmployerUser{},
		&domain.AdminAccessRequest{},
		&domain.PasswordResetToken{},
		&domain.Requisition{},
		&domain.Job{},
		&domain.Candidate{},
		&domain.Application{},
		&domain.Interview{},
		&domain.ActivityLog{},
		&domain.CareersSyncConfig{},
		&domain.CompanyPartner{},
		&domain.WorkspaceSetting{},
		&domain.WorkspaceMember{},
		&domain.CandidateSavedJob{},
		&domain.CandidateNotification{},
	)
	if err != nil {
		log.Printf("⚠️ AutoMigrate warning: %v", err)
	}
	if err := DB.AutoMigrate(&domain.EmployerUser{}, &domain.HrTodo{}, &domain.CandidatePortalUser{}); err != nil {
		log.Printf("⚠️ EmployerUser AutoMigrate warning: %v", err)
	}

	var count int64
	DB.Model(&domain.AdminUser{}).Count(&count)
	if count == 0 {
		hash, err := middleware.HashPassword("Admin@123")
		if err != nil {
			log.Printf("⚠️ Failed to hash default admin password: %v", err)
			return
		}
		DB.Create(&domain.AdminUser{
			Name:         "Admin",
			Email:        "admin@traceu.in",
			PasswordHash: hash,
			Role:         "Administrator",
		})
		log.Println("✅ Seeded default admin user: admin@traceu.in")
	}

	var employerCount int64
	DB.Model(&domain.EmployerUser{}).Count(&employerCount)
	if employerCount == 0 {
		hash, err := middleware.HashPassword("Employer@123")
		if err != nil {
			log.Printf("⚠️ Failed to hash default employer password: %v", err)
			return
		}
		DB.Create(&domain.EmployerUser{
			Name:         "HR Manager",
			Email:        "hr@traceu.in",
			PasswordHash: hash,
			CompanyName:  "TraceU Technologies",
			Role:         "HR Manager",
		})
		log.Println("✅ Seeded default employer user: hr@traceu.in")
	}

	var candUserCount int64
	DB.Model(&domain.CandidatePortalUser{}).Count(&candUserCount)
	if candUserCount == 0 {
		hash, err := middleware.HashPassword("Candidate@123")
		if err != nil {
			log.Printf("⚠️ Failed to hash default candidate password: %v", err)
			return
		}
		DB.Create(&domain.CandidatePortalUser{
			Name:         "Candidate User",
			Email:        "candidate@traceu.in",
			PasswordHash: hash,
			Role:         "Candidate",
			Location:     "Bengaluru, India",
		})
		log.Println("✅ Seeded default candidate user: candidate@traceu.in")
	}

	var syncCount int64
	DB.Model(&domain.CareersSyncConfig{}).Count(&syncCount)
	if syncCount == 0 {
		DB.Create(&domain.CareersSyncConfig{
			WebsiteURL:   "https://careers.traceu.com",
			Connected:    true,
			AutoSync:     true,
			JobsUpdated:  0,
			JobsImported: 0,
		})
	}
}

