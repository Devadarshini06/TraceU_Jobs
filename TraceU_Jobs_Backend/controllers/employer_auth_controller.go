package controllers

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/middleware"
	"traceu-jobs-backend/model"
)

func buildEmployerLoginResponse(emp domain.EmployerUser, keepSignedIn bool) (fiber.Map, error) {
	token, expiresAt, err := middleware.GenerateTokenForUserWithTTL(emp.ID, emp.Email, emp.Role, tokenTTL(keepSignedIn))
	if err != nil {
		return nil, err
	}
	return fiber.Map{
		"token":      token,
		"expires_at": expiresAt,
		"employer": fiber.Map{
			"id":           emp.ID,
			"name":         emp.Name,
			"email":        emp.Email,
			"company_name": emp.CompanyName,
			"role":         emp.Role,
			"avatar_url":   emp.AvatarURL,
		},
	}, nil
}

// EmployerLogin authenticates an employer/HR user via work email and password.
func EmployerLogin(c *fiber.Ctx) error {
	var req struct {
		Email        string `json:"email"`
		Password     string `json:"password"`
		KeepSignedIn bool   `json:"keep_signed_in"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" || req.Password == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Both work email and password are required",
		})
	}

	var emp domain.EmployerUser
	if result := database.DB.Where("LOWER(email) = ?", email).First(&emp); result.Error != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid work email or password",
		})
	}

	if !middleware.VerifyPassword(req.Password, emp.PasswordHash) {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid work email or password",
		})
	}

	resp, err := buildEmployerLoginResponse(emp, req.KeepSignedIn)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
			Error:   err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Employer login successful",
		Data:    resp,
	})
}

// EmployerRegister creates a new employer/HR account.
func EmployerRegister(c *fiber.Ctx) error {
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
			Error:   err.Error(),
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
	database.DB.Model(&domain.EmployerUser{}).Where("LOWER(email) = ?", email).Count(&existing)
	if existing > 0 {
		return c.Status(fiber.StatusConflict).JSON(model.APIResponse{
			Success: false,
			Message: "An employer account with this email already exists",
		})
	}

	hash, err := middleware.HashPassword(req.Password)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to hash password",
		})
	}

	company := strings.TrimSpace(req.CompanyName)
	if company == "" {
		company = "TraceU Technologies"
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
			Message: "Failed to create employer account",
			Error:   err.Error(),
		})
	}

	resp, err := buildEmployerLoginResponse(emp, true)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Employer account created successfully",
		Data:    resp,
	})
}

// EmployerOAuthLogin handles Google or LinkedIn sign-in for the employer portal.
func EmployerOAuthLogin(c *fiber.Ctx) error {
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
			Error:   err.Error(),
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Work email is required for OAuth login",
		})
	}

	var emp domain.EmployerUser
	if result := database.DB.Where("LOWER(email) = ?", email).First(&emp); result.Error != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(model.APIResponse{
			Success: false,
			Message: "This email is not registered as an employer account. Please register first.",
		})
	}

	if req.AvatarURL != "" && emp.AvatarURL != req.AvatarURL {
		database.DB.Model(&emp).Updates(map[string]interface{}{
			"avatar_url": req.AvatarURL,
			"provider":   provider,
		})
		emp.AvatarURL = req.AvatarURL
	}

	resp, err := buildEmployerLoginResponse(emp, req.KeepSignedIn)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate authentication token",
			Error:   err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "OAuth login successful",
		Data:    resp,
	})
}

// EmployerForgotPassword generates a reset token for an employer account.
func EmployerForgotPassword(c *fiber.Ctx) error {
	var req model.ForgotPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Work email is required",
		})
	}

	var emp domain.EmployerUser
	if result := database.DB.Where("LOWER(email) = ?", email).First(&emp); result.Error != nil {
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "If that work email is registered, a password reset link has been sent.",
		})
	}

	rawToken := make([]byte, 24)
	if _, err := rand.Read(rawToken); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to generate reset token",
		})
	}
	resetToken := hex.EncodeToString(rawToken)

	database.DB.Create(&domain.PasswordResetToken{
		Email:     emp.Email,
		Token:     resetToken,
		ExpiresAt: time.Now().Add(30 * time.Minute),
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Password reset link has been sent to your registered work email.",
	})
}

// EmployerLogout acknowledges employer logout.
func EmployerLogout(c *fiber.Ctx) error {
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Logged out successfully",
	})
}

// GetEmployerProfile returns the currently authenticated employer user.
func GetEmployerProfile(c *fiber.Ctx) error {
	empID, _ := c.Locals("employer_id").(uint)
	var emp domain.EmployerUser
	if result := database.DB.First(&emp, empID); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Employer account not found",
		})
	}
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Employer profile retrieved",
		Data: fiber.Map{
			"id":           emp.ID,
			"name":         emp.Name,
			"email":        emp.Email,
			"company_name": emp.CompanyName,
			"role":         emp.Role,
			"avatar_url":   emp.AvatarURL,
		},
	})
}

