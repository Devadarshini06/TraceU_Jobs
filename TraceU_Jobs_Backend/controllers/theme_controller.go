package controllers

import (
	"strings"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
)

type themePayload struct {
	ThemeMode string `json:"theme_mode"`
}

func normalizeThemeMode(raw string) (string, bool) {
	mode := strings.ToLower(strings.TrimSpace(raw))
	if mode == "light" || mode == "dark" {
		return mode, true
	}
	return "", false
}

func getThemePreference(c *fiber.Ctx, model interface{}, id interface{}) error {
	var row struct {
		ThemeMode string `gorm:"column:theme_mode"`
	}
	if err := database.DB.Model(model).Select("theme_mode").Where("id = ?", id).First(&row).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "User not found",
		})
	}
	mode := row.ThemeMode
	if mode != "dark" {
		mode = "light"
	}
	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"theme_mode": mode,
		},
	})
}

func updateThemePreference(c *fiber.Ctx, model interface{}, id interface{}) error {
	var body themePayload
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Invalid request payload",
		})
	}
	mode, ok := normalizeThemeMode(body.ThemeMode)
	if !ok {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "theme_mode must be 'light' or 'dark'",
		})
	}
	res := database.DB.Model(model).Where("id = ?", id).Update("theme_mode", mode)
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Failed to update theme preference",
		})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "User not found",
		})
	}
	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"theme_mode": mode,
		},
	})
}

// GetAdminTheme returns the authenticated admin's theme preference.
func GetAdminTheme(c *fiber.Ctx) error {
	return getThemePreference(c, &domain.AdminUser{}, c.Locals("admin_id"))
}

// UpdateAdminTheme saves the authenticated admin's theme preference.
func UpdateAdminTheme(c *fiber.Ctx) error {
	return updateThemePreference(c, &domain.AdminUser{}, c.Locals("admin_id"))
}

// GetHrTheme returns the authenticated HR/employer user's theme preference.
func GetHrTheme(c *fiber.Ctx) error {
	return getThemePreference(c, &domain.EmployerUser{}, c.Locals("employer_id"))
}

// UpdateHrTheme saves the authenticated HR/employer user's theme preference.
func UpdateHrTheme(c *fiber.Ctx) error {
	return updateThemePreference(c, &domain.EmployerUser{}, c.Locals("employer_id"))
}

// GetCandidateTheme returns the authenticated candidate user's theme preference.
func GetCandidateTheme(c *fiber.Ctx) error {
	return getThemePreference(c, &domain.CandidatePortalUser{}, c.Locals("candidate_user_id"))
}

// UpdateCandidateTheme saves the authenticated candidate user's theme preference.
func UpdateCandidateTheme(c *fiber.Ctx) error {
	return updateThemePreference(c, &domain.CandidatePortalUser{}, c.Locals("candidate_user_id"))
}

