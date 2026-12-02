package controllers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/middleware"
	"traceu-jobs-backend/model"
)

func buildCandidateLoginResponse(u domain.CandidatePortalUser, keepSignedIn bool) (fiber.Map, error) {
	token, expiresAt, err := middleware.GenerateTokenForUserWithTTL(u.ID, u.Email, "candidate", tokenTTL(keepSignedIn))
	if err != nil {
		return nil, err
	}
	return fiber.Map{
		"token":      token,
		"expires_at": expiresAt,
		"candidate": fiber.Map{
			"id":         u.ID,
			"name":       u.Name,
			"email":      u.Email,
			"phone":      u.Phone,
			"location":   u.Location,
			"role":       u.Role,
			"avatar_url": u.AvatarURL,
		},
	}, nil
}

// CandidateLogin authenticates a candidate portal user.
func CandidateLogin(c *fiber.Ctx) error {
	var req struct {
		Email        string `json:"email"`
		Password     string `json:"password"`
		KeepSignedIn bool   `json:"keep_signed_in"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" || req.Password == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Both email and password are required",
		})
	}

	var u domain.CandidatePortalUser
	if err := database.DB.Where("LOWER(email) = ?", email).First(&u).Error; err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid email or password",
		})
	}
	if !middleware.VerifyPassword(req.Password, u.PasswordHash) {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid email or password",
		})
	}

	resp, err := buildCandidateLoginResponse(u, req.KeepSignedIn)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate login successful",
		Data:    resp,
	})
}

// CandidateRegister creates a new candidate portal account.
func CandidateRegister(c *fiber.Ctx) error {
	var req struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Phone    string `json:"phone"`
		Location string `json:"location"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	name := strings.TrimSpace(req.Name)
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if name == "" || email == "" || len(req.Password) < 6 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Name, valid email, and password (min 6 chars) are required",
		})
	}

	var existing int64
	database.DB.Model(&domain.CandidatePortalUser{}).Where("LOWER(email) = ?", email).Count(&existing)
	if existing > 0 {
		return c.Status(fiber.StatusConflict).JSON(model.APIResponse{
			Success: false,
			Message: "A candidate account with this email already exists",
		})
	}

	hash, err := middleware.HashPassword(req.Password)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to hash password",
		})
	}

	u := domain.CandidatePortalUser{
		Name:         name,
		Email:        email,
		PasswordHash: hash,
		Phone:        strings.TrimSpace(req.Phone),
		Location:     strings.TrimSpace(req.Location),
		Role:         "Candidate",
		Provider:     "local",
	}
	if err := database.DB.Create(&u).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create candidate account",
		})
	}

	resp, err := buildCandidateLoginResponse(u, true)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate account created successfully",
		Data:    resp,
	})
}

// CandidateOAuthLogin handles Google or LinkedIn sign-in for the candidate portal.
func CandidateOAuthLogin(c *fiber.Ctx) error {
	provider := strings.ToLower(c.Params("provider"))
	if provider != "google" && provider != "linkedin" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Unsupported OAuth provider (use google or linkedin)",
		})
	}

	var req model.OAuthLoginRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Email is required for OAuth login",
		})
	}

	var u domain.CandidatePortalUser
	if err := database.DB.Where("LOWER(email) = ?", email).First(&u).Error; err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "This email is not registered as a candidate account. Please register first.",
		})
	}

	resp, err := buildCandidateLoginResponse(u, req.KeepSignedIn)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "OAuth login successful",
		Data:    resp,
	})
}

// CandidateForgotPassword generates a reset token for a candidate account.
func CandidateForgotPassword(c *fiber.Ctx) error {
	var req model.ForgotPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Email is required",
		})
	}

	var u domain.CandidatePortalUser
	if err := database.DB.Where("LOWER(email) = ?", email).First(&u).Error; err == nil {
		rawToken := make([]byte, 24)
		if _, err := rand.Read(rawToken); err == nil {
			database.DB.Create(&domain.PasswordResetToken{
				Email:     u.Email,
				Token:     hex.EncodeToString(rawToken),
				ExpiresAt: time.Now().Add(30 * time.Minute),
			})
		}
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "If that email is registered, a password reset link has been sent.",
	})
}

// CandidateLogout acknowledges candidate logout.
func CandidateLogout(c *fiber.Ctx) error {
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Logged out successfully",
	})
}

// GetCandidatePortalProfile returns the currently authenticated candidate.
func GetCandidatePortalProfile(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	var u domain.CandidatePortalUser
	if err := database.DB.First(&u, uid).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate account not found",
		})
	}
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate profile retrieved",
		Data:    u,
	})
}

func getWorkspaceCompanyName() string {
	var row domain.WorkspaceSetting
	if err := database.DB.Where("setting_key = ?", "branding").First(&row).Error; err == nil && json.Valid([]byte(row.Payload)) {
		var b struct {
			CompanyName string `json:"companyName"`
		}
		if err := json.Unmarshal([]byte(row.Payload), &b); err == nil && strings.TrimSpace(b.CompanyName) != "" {
			return strings.TrimSpace(b.CompanyName)
		}
	}
	return "TraceU Technologies"
}

// GetCandidateJobs returns all active/published non-internship jobs created by Admin/HR.
func GetCandidateJobs(c *fiber.Ctx) error {
	var jobs []domain.Job
	if err := database.DB.
		Where("job_type <> ? AND status IN ?", "internship", []string{"published", "open", "active"}).
		Order("created_at DESC").
		Find(&jobs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch jobs",
		})
	}

	company := getWorkspaceCompanyName()
	items := make([]fiber.Map, 0, len(jobs))
	for _, j := range jobs {
		jobCompany := strings.TrimSpace(j.Company)
		if jobCompany == "" {
			jobCompany = company
		}
		items = append(items, fiber.Map{
			"id":          fmt.Sprintf("JOB-%04d", j.ID),
			"db_id":       j.ID,
			"title":       j.Title,
			"company":     jobCompany,
			"department":  j.Department,
			"location":    j.Location,
			"job_type":    j.JobType,
			"status":      j.Status,
			"views":       j.Views,
			"created_at":  j.CreatedAt,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Jobs retrieved successfully",
		Data:    items,
	})
}

// GetCandidateInternships returns all active/published internships created by Admin/HR.
func GetCandidateInternships(c *fiber.Ctx) error {
	var jobs []domain.Job
	if err := database.DB.
		Where("job_type = ? AND status IN ?", "internship", []string{"published", "open", "active"}).
		Order("created_at DESC").
		Find(&jobs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch internships",
		})
	}

	company := getWorkspaceCompanyName()
	items := make([]fiber.Map, 0, len(jobs))
	for _, j := range jobs {
		jobCompany := strings.TrimSpace(j.Company)
		if jobCompany == "" {
			jobCompany = company
		}
		items = append(items, fiber.Map{
			"id":         fmt.Sprintf("INT-%04d", j.ID),
			"db_id":      j.ID,
			"title":      j.Title,
			"company":    jobCompany,
			"department": j.Department,
			"location":   j.Location,
			"job_type":   j.JobType,
			"status":     j.Status,
			"created_at": j.CreatedAt,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Internships retrieved successfully",
		Data:    items,
	})
}

// CandidateApplyToJob records a candidate application for a posted job or internship.
func CandidateApplyToJob(c *fiber.Ctx) error {
	var req struct {
		JobID      uint   `json:"job_id"`
		FullName   string `json:"full_name"`
		Email      string `json:"email"`
		Mobile     string `json:"mobile"`
		Location   string `json:"location"`
		Experience string `json:"experience"`
		Skills     string `json:"skills"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	if req.JobID == 0 || strings.TrimSpace(req.FullName) == "" || strings.TrimSpace(req.Email) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Job ID, full name, and email are required",
		})
	}

	var job domain.Job
	if err := database.DB.First(&job, req.JobID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Job not found",
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	var cand domain.Candidate
	if err := database.DB.Where("LOWER(email) = ?", email).First(&cand).Error; err != nil {
		cand = domain.Candidate{
			Name:       strings.TrimSpace(req.FullName),
			Email:      email,
			Phone:      strings.TrimSpace(req.Mobile),
			Location:   strings.TrimSpace(req.Location),
			Experience: strings.TrimSpace(req.Experience),
			Skills:     strings.TrimSpace(req.Skills),
			Source:     "Candidate Portal",
			Status:     "Active",
		}
		database.DB.Create(&cand)
	}

	var existingApp domain.Application
	if err := database.DB.Where("candidate_id = ? AND job_id = ?", cand.ID, job.ID).First(&existingApp).Error; err == nil {
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "Application already submitted for this role",
			Data:    existingApp,
		})
	}

	app := domain.Application{
		CandidateID: cand.ID,
		JobID:       job.ID,
		Stage:       "applied",
		MatchScore:  85,
		AppliedAt:   time.Now(),
	}
	if err := database.DB.Create(&app).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to submit application",
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "New application received",
		Description: fmt.Sprintf("by %s for %s", cand.Name, job.Title),
		EntityType:  "application",
		EntityID:    app.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Application submitted successfully",
		Data:    app,
	})
}
