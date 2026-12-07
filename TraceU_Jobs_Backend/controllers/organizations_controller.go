package controllers

import (
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/middleware"
	"traceu-jobs-backend/model"
)

// getEmployerCompany returns the company name for an HR request (when employer_id is in Locals).
// Returns ("", false) for Admin requests.
func getEmployerCompany(c *fiber.Ctx) (string, bool) {
	empID, ok := c.Locals("employer_id").(uint)
	if !ok || empID == 0 {
		return "", false
	}
	var emp domain.EmployerUser
	if err := database.DB.Select("id", "company_name").First(&emp, empID).Error; err != nil {
		return "", true
	}
	company := strings.TrimSpace(emp.CompanyName)
	if company == "" {
		company = "TraceU Technologies"
	}
	return company, true
}

// companyMatchNames returns normalized lowercase company names for matching jobs/requisitions.
func companyMatchNames(company string) []string {
	norm := strings.ToLower(strings.TrimSpace(company))
	if norm == "" {
		return nil
	}
	if norm == "traceu technologies" || norm == "traceu" {
		return []string{"traceu technologies", "traceu"}
	}
	return []string{norm}
}

func companyMatches(recordCompany, hrCompany string) bool {
	rec := strings.ToLower(strings.TrimSpace(recordCompany))
	for _, m := range companyMatchNames(hrCompany) {
		if rec == m {
			return true
		}
	}
	return false
}

// GetAdminOrganizations lists all registered HR/Employer companies with posting & application counts.
func GetAdminOrganizations(c *fiber.Ctx) error {
	var employers []domain.EmployerUser
	if err := database.DB.Order("created_at DESC").Find(&employers).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch organizations",
			Error:   err.Error(),
		})
	}

	var jobs []domain.Job
	database.DB.Select("id", "company", "job_type", "status").Find(&jobs)

	type appCountRow struct {
		JobID uint
		Count int64
	}
	var appRows []appCountRow
	database.DB.Model(&domain.Application{}).Select("job_id, COUNT(*) as count").Group("job_id").Scan(&appRows)
	appCountByJob := make(map[uint]int64, len(appRows))
	for _, r := range appRows {
		appCountByJob[r.JobID] = r.Count
	}

	items := make([]fiber.Map, 0, len(employers))
	for _, emp := range employers {
		var jobsCount, publishedJobsCount, internshipsCount, applicationsCount int64
		for _, j := range jobs {
			if companyMatches(j.Company, emp.CompanyName) {
				if j.JobType == "internship" {
					internshipsCount++
				} else {
					jobsCount++
					if j.Status == "published" || j.Status == "open" || j.Status == "active" {
						publishedJobsCount++
					}
				}
				applicationsCount += appCountByJob[j.ID]
			}
		}
		items = append(items, fiber.Map{
			"id":                   emp.ID,
			"name":                 emp.Name,
			"email":                emp.Email,
			"company_name":         emp.CompanyName,
			"role":                 emp.Role,
			"provider":             emp.Provider,
			"jobs_count":           jobsCount,
			"published_jobs_count": publishedJobsCount,
			"internships_count":    internshipsCount,
			"applications_count":   applicationsCount,
			"created_at":           emp.CreatedAt,
			"updated_at":           emp.UpdatedAt,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Organizations retrieved successfully",
		Data:    items,
	})
}

// validateStrongPassword enforces min 8 chars, uppercase, lowercase, digit, and special character.
func validateStrongPassword(password string) string {
	if len(password) < 8 {
		return "Password must be at least 8 characters long"
	}
	var hasUpper, hasLower, hasDigit, hasSpecial bool
	for _, r := range password {
		switch {
		case r >= 'A' && r <= 'Z':
			hasUpper = true
		case r >= 'a' && r <= 'z':
			hasLower = true
		case r >= '0' && r <= '9':
			hasDigit = true
		default:
			hasSpecial = true
		}
	}
	if !hasUpper || !hasLower || !hasDigit || !hasSpecial {
		return "Password must include uppercase, lowercase, number, and special character"
	}
	return ""
}

// CreateAdminOrganization registers a new company / HR login from the Admin portal.
func CreateAdminOrganization(c *fiber.Ctx) error {
	var req struct {
		Name        string `json:"name"`
		Email       string `json:"email"`
		Password    string `json:"password"`
		CompanyName string `json:"company_name"`
		Role        string `json:"role"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	name := strings.TrimSpace(req.Name)
	email := strings.TrimSpace(strings.ToLower(req.Email))
	company := strings.TrimSpace(req.CompanyName)
	password := req.Password
	if name == "" || email == "" || company == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Name, email, and company name are required",
		})
	}
	if pwErr := validateStrongPassword(password); pwErr != "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: pwErr,
		})
	}

	var existing domain.EmployerUser
	if err := database.DB.Where("LOWER(email) = ?", email).First(&existing).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(model.APIResponse{
			Success: false,
			Message: "An HR account with this email already exists",
		})
	}

	hash, err := middleware.HashPassword(password)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to hash password",
		})
	}

	role := strings.TrimSpace(req.Role)
	if role == "" {
		role = "HR Manager"
	}

	emp := domain.EmployerUser{
		Name:         name,
		Email:        email,
		PasswordHash: hash,
		CompanyName:  company,
		Role:         role,
		Provider:     "local",
	}
	if err := database.DB.Create(&emp).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create organization",
			Error:   err.Error(),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Organization HR account created successfully",
		Data:    emp,
	})
}

// UpdateAdminOrganization updates an existing organization / HR account.
func UpdateAdminOrganization(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid organization ID",
		})
	}

	var emp domain.EmployerUser
	if err := database.DB.First(&emp, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Organization not found",
		})
	}

	var req struct {
		Name        string `json:"name"`
		Email       string `json:"email"`
		CompanyName string `json:"company_name"`
		Role        string `json:"role"`
		Password    string `json:"password"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	if v := strings.TrimSpace(req.Name); v != "" {
		emp.Name = v
	}
	if v := strings.TrimSpace(strings.ToLower(req.Email)); v != "" {
		emp.Email = v
	}
	if v := strings.TrimSpace(req.CompanyName); v != "" {
		emp.CompanyName = v
	}
	if v := strings.TrimSpace(req.Role); v != "" {
		emp.Role = v
	}
	if req.Password != "" {
		if pwErr := validateStrongPassword(req.Password); pwErr != "" {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: pwErr,
			})
		}
		if hash, err := middleware.HashPassword(req.Password); err == nil {
			emp.PasswordHash = hash
		}
	}

	if err := database.DB.Save(&emp).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update organization",
			Error:   err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Organization updated successfully",
		Data:    emp,
	})
}

// DeleteAdminOrganization removes an organization / HR account.
func DeleteAdminOrganization(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid organization ID",
		})
	}

	if err := database.DB.Delete(&domain.EmployerUser{}, id).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete organization",
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Organization deleted successfully",
	})
}

