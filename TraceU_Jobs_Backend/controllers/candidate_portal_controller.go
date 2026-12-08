package controllers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strconv"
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

	upsertCandidateDirectoryRecord(u.Name, u.Email, u.Phone, u.Location, "")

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

func upsertCandidateDirectoryRecord(name, email, phone, location, company string) {
	email = strings.TrimSpace(strings.ToLower(email))
	if email == "" {
		return
	}
	var existing domain.Candidate
	err := database.DB.Where("LOWER(email) = ?", email).First(&existing).Error
	if err == nil {
		updates := map[string]interface{}{}
		if strings.TrimSpace(name) != "" && strings.TrimSpace(existing.Name) == "" {
			updates["name"] = strings.TrimSpace(name)
		}
		if strings.TrimSpace(phone) != "" && strings.TrimSpace(existing.Phone) == "" {
			updates["phone"] = strings.TrimSpace(phone)
		}
		if strings.TrimSpace(location) != "" && strings.TrimSpace(existing.Location) == "" {
			updates["location"] = strings.TrimSpace(location)
		}
		if strings.TrimSpace(company) != "" && strings.TrimSpace(existing.Company) == "" {
			updates["company"] = strings.TrimSpace(company)
		}
		if len(updates) > 0 {
			database.DB.Model(&existing).Updates(updates)
		}
		return
	}

	loc := strings.TrimSpace(location)
	if loc == "" {
		loc = "Bengaluru"
	}
	comp := strings.TrimSpace(company)
	if comp == "" {
		comp = getWorkspaceCompanyName()
	}

	database.DB.Create(&domain.Candidate{
		Name:         strings.TrimSpace(name),
		Email:        email,
		Phone:        strings.TrimSpace(phone),
		CurrentRole:  "Job Seeker",
		Department:   "General",
		Experience:   "0-2 yrs",
		Location:     loc,
		Company:      comp,
		Source:       "Candidate Portal",
		Status:       "active",
		Availability: "Active",
	})
}

// CandidateRegister creates a new candidate portal account.
func CandidateRegister(c *fiber.Ctx) error {
	var req struct {
		Name        string `json:"name"`
		Email       string `json:"email"`
		Password    string `json:"password"`
		Phone       string `json:"phone"`
		Location    string `json:"location"`
		Company     string `json:"company"`
		CompanyName string `json:"company_name"`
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

	company := strings.TrimSpace(req.Company)
	if company == "" {
		company = strings.TrimSpace(req.CompanyName)
	}
	if company == "" {
		company = getWorkspaceCompanyName()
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

	upsertCandidateDirectoryRecord(name, email, u.Phone, u.Location, company)
	database.DB.Create(&domain.ActivityLog{
		Title:       "New candidate registered",
		Description: name + " (" + email + ") registered for " + company,
		EntityType:  "candidate",
		EntityID:    u.ID,
	})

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

	upsertCandidateDirectoryRecord(u.Name, u.Email, u.Phone, u.Location, "")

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
			"id":           fmt.Sprintf("JOB-%04d", j.ID),
			"db_id":        j.ID,
			"title":        j.Title,
			"company":      jobCompany,
			"department":   j.Department,
			"location":     j.Location,
			"work_mode":    j.WorkMode,
			"skills":       j.Skills,
			"description":  j.Description,
			"requirements": j.Requirements,
			"job_type":     j.JobType,
			"status":       j.Status,
			"views":        j.Views,
			"created_at":   j.CreatedAt,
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
			"id":          fmt.Sprintf("INT-%04d", j.ID),
			"db_id":       j.ID,
			"title":       j.Title,
			"company":     jobCompany,
			"department":  j.Department,
			"location":    j.Location,
			"work_mode":   j.WorkMode,
			"duration":    j.Duration,
			"stipend":     j.Stipend,
			"skills":      j.Skills,
			"description": j.Description,
			"job_type":    j.JobType,
			"status":      j.Status,
			"created_at":  j.CreatedAt,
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
			Company:    job.Company,
			Source:     "Candidate Portal",
			Status:     "active",
		}
		database.DB.Create(&cand)
	} else {
		updates := map[string]interface{}{}
		if strings.TrimSpace(cand.Company) == "" && strings.TrimSpace(job.Company) != "" {
			updates["company"] = job.Company
		}
		if strings.TrimSpace(cand.Phone) == "" && strings.TrimSpace(req.Mobile) != "" {
			updates["phone"] = strings.TrimSpace(req.Mobile)
		}
		if strings.TrimSpace(cand.Location) == "" && strings.TrimSpace(req.Location) != "" {
			updates["location"] = strings.TrimSpace(req.Location)
		}
		if strings.TrimSpace(cand.Experience) == "" && strings.TrimSpace(req.Experience) != "" {
			updates["experience"] = strings.TrimSpace(req.Experience)
		}
		if strings.TrimSpace(cand.Skills) == "" && strings.TrimSpace(req.Skills) != "" {
			updates["skills"] = strings.TrimSpace(req.Skills)
		}
		if len(updates) > 0 {
			database.DB.Model(&cand).Updates(updates)
		}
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
		Description: fmt.Sprintf("by %s for %s (%s)", cand.Name, job.Title, job.Company),
		EntityType:  "application",
		EntityID:    app.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Application submitted successfully",
		Data:    app,
	})
}

// UpdateCandidatePortalProfile updates the authenticated candidate's profile & extended JSON data.
func UpdateCandidatePortalProfile(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	var u domain.CandidatePortalUser
	if err := database.DB.First(&u, uid).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate account not found",
		})
	}

	var req struct {
		Name        string `json:"name"`
		Phone       string `json:"phone"`
		Location    string `json:"location"`
		ProfileJSON string `json:"profile_json"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	if v := strings.TrimSpace(req.Name); v != "" {
		u.Name = v
	}
	if v := strings.TrimSpace(req.Phone); v != "" {
		u.Phone = v
	}
	if v := strings.TrimSpace(req.Location); v != "" {
		u.Location = v
	}
	if strings.TrimSpace(req.ProfileJSON) != "" && json.Valid([]byte(req.ProfileJSON)) {
		u.ProfileJSON = req.ProfileJSON
	}

	if err := database.DB.Save(&u).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update candidate profile",
		})
	}

	upsertCandidateDirectoryRecord(u.Name, u.Email, u.Phone, u.Location, "")
	database.DB.Model(&domain.Candidate{}).Where("LOWER(email) = ?", strings.ToLower(u.Email)).Updates(map[string]interface{}{
		"name":     u.Name,
		"phone":    u.Phone,
		"location": u.Location,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate profile updated successfully",
		Data:    u,
	})
}

// GetCandidateApplications returns all applications submitted by the authenticated candidate's email.
func GetCandidateApplications(c *fiber.Ctx) error {
	email, _ := c.Locals("candidate_email").(string)
	email = strings.TrimSpace(strings.ToLower(email))

	var cand domain.Candidate
	if err := database.DB.Where("LOWER(email) = ?", email).First(&cand).Error; err != nil {
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "No applications yet",
			Data:    []fiber.Map{},
		})
	}

	var apps []domain.Application
	database.DB.Preload("Job").Where("candidate_id = ?", cand.ID).Order("applied_at DESC").Find(&apps)

	items := make([]fiber.Map, 0, len(apps))
	for _, a := range apps {
		jobTitle := a.Job.Title
		company := a.Job.Company
		if strings.TrimSpace(company) == "" {
			company = "TraceU Technologies"
		}
		items = append(items, fiber.Map{
			"id":          a.ID,
			"job_id":      a.JobID,
			"title":       jobTitle,
			"company":     company,
			"location":    a.Job.Location,
			"job_type":    a.Job.JobType,
			"stage":       a.Stage,
			"match_score": a.MatchScore,
			"applied_at":  a.AppliedAt,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate applications retrieved",
		Data:    items,
	})
}

// GetCandidateSavedJobs returns all jobs/internships bookmarked by the authenticated candidate.
func GetCandidateSavedJobs(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	var saved []domain.CandidateSavedJob
	database.DB.Where("candidate_user_id = ?", uid).Order("created_at DESC").Find(&saved)

	if len(saved) == 0 {
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "No saved jobs",
			Data:    []fiber.Map{},
		})
	}

	jobIDs := make([]uint, 0, len(saved))
	for _, s := range saved {
		jobIDs = append(jobIDs, s.JobID)
	}
	var jobs []domain.Job
	database.DB.Where("id IN ?", jobIDs).Find(&jobs)
	jobMap := make(map[uint]domain.Job, len(jobs))
	for _, j := range jobs {
		jobMap[j.ID] = j
	}

	items := make([]fiber.Map, 0, len(saved))
	for _, s := range saved {
		j, ok := jobMap[s.JobID]
		if !ok {
			continue
		}
		prefix := "JOB"
		itemType := "Job"
		if j.JobType == "internship" {
			prefix = "INT"
			itemType = "Internship"
		}
		company := strings.TrimSpace(j.Company)
		if company == "" {
			company = "TraceU Technologies"
		}
		items = append(items, fiber.Map{
			"id":         fmt.Sprintf("%s-%04d", prefix, j.ID),
			"db_id":      j.ID,
			"type":       itemType,
			"title":      j.Title,
			"company":    company,
			"department": j.Department,
			"location":   j.Location,
			"work_mode":  j.WorkMode,
			"duration":   j.Duration,
			"stipend":    j.Stipend,
			"job_type":   j.JobType,
			"status":     j.Status,
			"saved_at":   s.CreatedAt,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Saved jobs retrieved",
		Data:    items,
	})
}

// ToggleCandidateSavedJob saves or unsaves a job/internship for the authenticated candidate.
func ToggleCandidateSavedJob(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	var req struct {
		JobID uint `json:"job_id"`
	}
	if err := c.BodyParser(&req); err != nil || req.JobID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Valid job_id is required",
		})
	}

	var existing domain.CandidateSavedJob
	if err := database.DB.Where("candidate_user_id = ? AND job_id = ?", uid, req.JobID).First(&existing).Error; err == nil {
		database.DB.Delete(&existing)
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "Removed from saved items",
			Data:    fiber.Map{"saved": false, "job_id": req.JobID},
		})
	}

	entry := domain.CandidateSavedJob{
		CandidateUserID: uid,
		JobID:           req.JobID,
	}
	if err := database.DB.Create(&entry).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save item",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Saved successfully",
		Data:    fiber.Map{"saved": true, "job_id": req.JobID},
	})
}

// RemoveCandidateSavedJob deletes a saved job/internship by job ID.
func RemoveCandidateSavedJob(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	jobID, err := strconv.Atoi(c.Params("jobId"))
	if err != nil || jobID <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid job ID",
		})
	}

	database.DB.Where("candidate_user_id = ? AND job_id = ?", uid, uint(jobID)).Delete(&domain.CandidateSavedJob{})
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Removed from saved items",
	})
}

// GetCandidateCompanies returns all registered companies and their published jobs/internships count.
func GetCandidateCompanies(c *fiber.Ctx) error {
	var employers []domain.EmployerUser
	database.DB.Order("created_at DESC").Find(&employers)

	var jobs []domain.Job
	database.DB.Where("status IN ?", []string{"published", "open", "active"}).Find(&jobs)

	type companyAgg struct {
		Name            string
		JobsCount       int64
		InternshipsCount int64
		Locations       map[string]struct{}
	}

	byCompany := make(map[string]*companyAgg)
	ensure := func(name string) *companyAgg {
		trimmed := strings.TrimSpace(name)
		if trimmed == "" {
			trimmed = "TraceU Technologies"
		}
		key := strings.ToLower(trimmed)
		if key == "traceu" {
			key = "traceu technologies"
			trimmed = "TraceU Technologies"
		}
		if existing, ok := byCompany[key]; ok {
			return existing
		}
		agg := &companyAgg{Name: trimmed, Locations: make(map[string]struct{})}
		byCompany[key] = agg
		return agg
	}

	for _, emp := range employers {
		ensure(emp.CompanyName)
	}
	for _, j := range jobs {
		agg := ensure(j.Company)
		if j.JobType == "internship" {
			agg.InternshipsCount++
		} else {
			agg.JobsCount++
		}
		if loc := strings.TrimSpace(j.Location); loc != "" {
			agg.Locations[loc] = struct{}{}
		}
	}

	items := make([]fiber.Map, 0, len(byCompany))
	for _, agg := range byCompany {
		locs := make([]string, 0, len(agg.Locations))
		for l := range agg.Locations {
			locs = append(locs, l)
		}
		if len(locs) == 0 {
			locs = append(locs, "Bengaluru")
		}
		items = append(items, fiber.Map{
			"name":              agg.Name,
			"jobs_count":        agg.JobsCount,
			"internships_count": agg.InternshipsCount,
			"open_positions":    agg.JobsCount + agg.InternshipsCount,
			"locations":         locs,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Companies retrieved successfully",
		Data:    items,
	})
}

// notifyCandidatesForPublishedJob creates notifications for all registered candidates when a job or internship is published.
func notifyCandidatesForPublishedJob(job domain.Job) {
	st := strings.ToLower(strings.TrimSpace(job.Status))
	if st != "published" && st != "open" && st != "active" {
		return
	}

	var users []domain.CandidatePortalUser
	if err := database.DB.Select("id").Find(&users).Error; err != nil || len(users) == 0 {
		return
	}

	notifType := "job"
	label := "New Job Posted"
	if job.JobType == "internship" {
		notifType = "internship"
		label = "New Internship Posted"
	}
	company := strings.TrimSpace(job.Company)
	if company == "" {
		company = "TraceU Technologies"
	}

	for _, u := range users {
		var existing domain.CandidateNotification
		if err := database.DB.Where("candidate_user_id = ? AND job_id = ?", u.ID, job.ID).First(&existing).Error; err == nil {
			continue
		}
		database.DB.Create(&domain.CandidateNotification{
			CandidateUserID: u.ID,
			JobID:           job.ID,
			Type:            notifType,
			Title:           fmt.Sprintf("%s: %s", label, job.Title),
			Message:         fmt.Sprintf("%s is now hiring in %s (%s).", company, job.Location, job.Title),
			Company:         company,
			IsRead:          false,
		})
	}
}

// GetCandidateNotifications returns notifications and unread count for the logged-in candidate.
func GetCandidateNotifications(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	var list []domain.CandidateNotification
	database.DB.Where("candidate_user_id = ?", uid).Order("created_at DESC").Limit(30).Find(&list)

	var unread int64
	database.DB.Model(&domain.CandidateNotification{}).Where("candidate_user_id = ? AND is_read = ?", uid, false).Count(&unread)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Notifications retrieved successfully",
		Data: fiber.Map{
			"notifications": list,
			"unread_count":  unread,
		},
	})
}

// MarkCandidateNotificationRead marks a single notification as read.
func MarkCandidateNotificationRead(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid notification ID",
		})
	}

	database.DB.Model(&domain.CandidateNotification{}).
		Where("id = ? AND candidate_user_id = ?", uint(id), uid).
		Update("is_read", true)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Notification marked as read",
	})
}

// MarkAllCandidateNotificationsRead marks all notifications as read for the logged-in candidate.
func MarkAllCandidateNotificationsRead(c *fiber.Ctx) error {
	uid, _ := c.Locals("candidate_user_id").(uint)
	database.DB.Model(&domain.CandidateNotification{}).
		Where("candidate_user_id = ? AND is_read = ?", uid, false).
		Update("is_read", true)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "All notifications marked as read",
	})
}
