package routes

import (
	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/controllers"
	"traceu-jobs-backend/middleware"
)

// SetupRoutes registers all application endpoints
func SetupRoutes(app *fiber.App) {
	api := app.Group("/api/v1")

	// Employee endpoints
	employees := api.Group("/employees")
	employees.Get("/getemployee", controllers.GetEmployees) // GET /api/v1/employees/getemployee (Fetch all)
	employees.Get("/:id", controllers.GetEmployeeByID)      // GET /api/v1/employees/:id (Fetch one)
	employees.Post("/", controllers.CreateEmployee)         // POST /api/v1/employees (Create)
	employees.Put("/:id", controllers.UpdateEmployeeName)   // PUT /api/v1/employees/:id (Update name)
	employees.Patch("/:id", controllers.UpdateEmployeeName) // PATCH /api/v1/employees/:id (Update name)
	employees.Delete("/:id", controllers.DeleteEmployee)    // DELETE /api/v1/employees/:id (Delete)

	// Admin authentication & access (public)
	api.Get("/brand", controllers.GetPublicBrand)
	api.Post("/admin/login", controllers.AdminLogin)
	api.Post("/admin/oauth/:provider", controllers.AdminOAuthLogin)
	api.Post("/admin/forgot-password", controllers.AdminForgotPassword)
	api.Post("/admin/reset-password", controllers.AdminResetPassword)
	api.Post("/admin/request-access", controllers.AdminRequestAccess)
	api.Post("/admin/logout", controllers.AdminLogout)

	// Employer (HR) authentication (public + protected profile)
	api.Post("/employer/login", controllers.EmployerLogin)
	api.Post("/employer/register", controllers.EmployerRegister)
	api.Post("/employer/oauth/:provider", controllers.EmployerOAuthLogin)
	api.Post("/employer/forgot-password", controllers.EmployerForgotPassword)
	api.Post("/employer/logout", controllers.EmployerLogout)
	api.Get("/employer/me", middleware.EmployerAuthMiddleware, controllers.GetEmployerProfile)

	// Candidate portal authentication & job/internship browsing
	api.Post("/candidate/login", controllers.CandidateLogin)
	api.Post("/candidate/register", controllers.CandidateRegister)
	api.Post("/candidate/oauth/:provider", controllers.CandidateOAuthLogin)
	api.Post("/candidate/forgot-password", controllers.CandidateForgotPassword)
	api.Post("/candidate/logout", controllers.CandidateLogout)
	api.Get("/candidate/jobs", controllers.GetCandidateJobs)
	api.Get("/candidate/internships", controllers.GetCandidateInternships)
	api.Get("/candidate/companies", controllers.GetCandidateCompanies)
	api.Post("/candidate/apply", controllers.CandidateApplyToJob)
	api.Get("/candidate/me", middleware.CandidateAuthMiddleware, controllers.GetCandidatePortalProfile)
	api.Put("/candidate/me", middleware.CandidateAuthMiddleware, controllers.UpdateCandidatePortalProfile)
	api.Get("/candidate/applications", middleware.CandidateAuthMiddleware, controllers.GetCandidateApplications)
	api.Get("/candidate/saved", middleware.CandidateAuthMiddleware, controllers.GetCandidateSavedJobs)
	api.Post("/candidate/saved", middleware.CandidateAuthMiddleware, controllers.ToggleCandidateSavedJob)
	api.Delete("/candidate/saved/:jobId", middleware.CandidateAuthMiddleware, controllers.RemoveCandidateSavedJob)
	api.Get("/candidate/notifications", middleware.CandidateAuthMiddleware, controllers.GetCandidateNotifications)
	api.Patch("/candidate/notifications/:id/read", middleware.CandidateAuthMiddleware, controllers.MarkCandidateNotificationRead)
	api.Post("/candidate/notifications/read-all", middleware.CandidateAuthMiddleware, controllers.MarkAllCandidateNotificationsRead)
	api.Get("/candidate/theme", middleware.CandidateAuthMiddleware, controllers.GetCandidateTheme)
	api.Put("/candidate/theme", middleware.CandidateAuthMiddleware, controllers.UpdateCandidateTheme)

	// Protected HR portal endpoints
	hr := api.Group("/hr", middleware.EmployerAuthMiddleware)
	hr.Get("/me", controllers.GetEmployerProfile)
	hr.Get("/theme", controllers.GetHrTheme)
	hr.Put("/theme", controllers.UpdateHrTheme)
	hr.Get("/dashboard", controllers.GetHrDashboard)
	hr.Post("/todos", controllers.CreateHrTodo)
	hr.Patch("/todos/:id", controllers.ToggleHrTodo)
	hr.Delete("/todos/:id", controllers.DeleteHrTodo)
	hr.Patch("/applications/:id/stage", controllers.UpdateHrApplicationStage)
	hr.Patch("/applications/:id", controllers.UpdateApplicationDetails)
	hr.Post("/applications/:id/talent-pool", controllers.MoveApplicationToTalentPool)

	hr.Get("/requisitions", controllers.GetRequisitions)
	hr.Get("/requisitions/status-summary", controllers.GetRequisitionStatusSummary)
	hr.Post("/requisitions", controllers.CreateRequisition)
	hr.Put("/requisitions/:id", controllers.UpdateRequisition)
	hr.Patch("/requisitions/:id/status", controllers.UpdateRequisitionStatus)
	hr.Delete("/requisitions/:id", controllers.DeleteRequisition)

	hr.Get("/jobs", controllers.GetJobs)
	hr.Post("/jobs", controllers.CreateJob)
	hr.Post("/jobs/publish-boards", controllers.PublishToJobBoards)
	hr.Put("/jobs/:id", controllers.UpdateJob)
	hr.Patch("/jobs/:id/status", controllers.UpdateJobStatus)
	hr.Delete("/jobs/:id", controllers.DeleteJob)

	hr.Get("/activity", controllers.GetRecentActivity)

	hr.Get("/careers-sync", controllers.GetCareersSync)
	hr.Patch("/careers-sync", controllers.UpdateCareersSync)
	hr.Post("/careers-sync/sync", controllers.TriggerCareersSync)

	hr.Get("/candidates", controllers.GetCandidates)
	hr.Post("/candidates", controllers.CreateCandidate)
	hr.Post("/candidates/import", controllers.ImportCandidates)
	hr.Post("/candidates/upload-resume", controllers.UploadStandaloneResume)
	hr.Put("/candidates/:id", controllers.UpdateCandidate)
	hr.Patch("/candidates/:id/status", controllers.UpdateCandidateStatus)
	hr.Post("/candidates/:id/resume", controllers.UploadCandidateResume)
	hr.Delete("/candidates/:id", controllers.DeleteCandidate)

	hr.Get("/applications", controllers.GetApplications)
	hr.Post("/applications", controllers.CreateApplication)
	hr.Post("/applications/:id/resume", controllers.UploadApplicationResume)
	hr.Delete("/applications/:id", controllers.DeleteApplication)

	hr.Get("/interviews", controllers.GetInterviews)
	hr.Post("/interviews", controllers.CreateInterview)

	hr.Get("/talent-pool", controllers.GetTalentPool)
	hr.Post("/talent-pool", controllers.AddToTalentPool)
	hr.Post("/talent-pool/import", controllers.ImportTalentPool)
	hr.Patch("/talent-pool/:id/availability", controllers.UpdateTalentPoolAvailability)
	hr.Get("/talent-pool/:id/notes", controllers.GetTalentPoolNotes)
	hr.Post("/talent-pool/:id/notes", controllers.AddTalentPoolNote)
	hr.Post("/talent-pool/:id/contact", controllers.ContactTalentPoolCandidate)
	hr.Delete("/talent-pool/:id", controllers.RemoveFromTalentPool)

	hr.Get("/internships", controllers.GetInternships)
	hr.Post("/internships", controllers.CreateInternship)
	hr.Post("/internships/invite-company", controllers.InviteInternshipCompany)
	hr.Get("/internships/:id/applications", controllers.GetInternshipApplications)
	hr.Put("/internships/:id", controllers.UpdateInternship)
	hr.Patch("/internships/:id/status", controllers.UpdateInternshipStatus)
	hr.Delete("/internships/:id", controllers.DeleteInternship)

	hr.Get("/analytics", controllers.GetAnalytics)

	hr.Get("/settings", controllers.GetSettings)
	hr.Put("/settings/:section", controllers.SaveSettingsSection)
	hr.Get("/settings/audit-logs", controllers.GetAuditLogs)
	hr.Get("/settings/security/export", controllers.ExportSecurityData)
	hr.Post("/settings/integrations/:id/test", controllers.TestIntegrationConnection)
	hr.Post("/settings/users", controllers.InviteWorkspaceUser)
	hr.Patch("/settings/users/:id", controllers.UpdateWorkspaceUser)
	hr.Delete("/settings/users/:id", controllers.DeleteWorkspaceUser)

	// Protected admin endpoints
	admin := api.Group("/admin", middleware.AdminAuthMiddleware)
	admin.Get("/me", controllers.GetAdminProfile)
	admin.Get("/theme", controllers.GetAdminTheme)
	admin.Put("/theme", controllers.UpdateAdminTheme)
	admin.Get("/dashboard", controllers.GetAdminDashboard)

	admin.Get("/organizations", controllers.GetAdminOrganizations)
	admin.Post("/organizations", controllers.CreateAdminOrganization)
	admin.Put("/organizations/:id", controllers.UpdateAdminOrganization)
	admin.Delete("/organizations/:id", controllers.DeleteAdminOrganization)

	admin.Get("/jobs", controllers.GetJobs)
	admin.Post("/jobs", controllers.CreateJob)
	admin.Post("/jobs/publish-boards", controllers.PublishToJobBoards)
	admin.Put("/jobs/:id", controllers.UpdateJob)
	admin.Patch("/jobs/:id/status", controllers.UpdateJobStatus)
	admin.Delete("/jobs/:id", controllers.DeleteJob)

	admin.Get("/requisitions", controllers.GetRequisitions)
	admin.Get("/requisitions/status-summary", controllers.GetRequisitionStatusSummary)
	admin.Post("/requisitions", controllers.CreateRequisition)
	admin.Put("/requisitions/:id", controllers.UpdateRequisition)
	admin.Patch("/requisitions/:id/status", controllers.UpdateRequisitionStatus)
	admin.Delete("/requisitions/:id", controllers.DeleteRequisition)

	admin.Get("/activity", controllers.GetRecentActivity)

	admin.Get("/careers-sync", controllers.GetCareersSync)
	admin.Patch("/careers-sync", controllers.UpdateCareersSync)
	admin.Post("/careers-sync/sync", controllers.TriggerCareersSync)

	admin.Get("/candidates", controllers.GetCandidates)
	admin.Post("/candidates", controllers.CreateCandidate)
	admin.Post("/candidates/import", controllers.ImportCandidates)
	admin.Post("/candidates/upload-resume", controllers.UploadStandaloneResume)
	admin.Put("/candidates/:id", controllers.UpdateCandidate)
	admin.Patch("/candidates/:id/status", controllers.UpdateCandidateStatus)
	admin.Post("/candidates/:id/resume", controllers.UploadCandidateResume)
	admin.Delete("/candidates/:id", controllers.DeleteCandidate)

	admin.Get("/applications", controllers.GetApplications)
	admin.Post("/applications", controllers.CreateApplication)
	admin.Patch("/applications/:id/stage", controllers.UpdateApplicationStage)
	admin.Patch("/applications/:id", controllers.UpdateApplicationDetails)
	admin.Post("/applications/:id/talent-pool", controllers.MoveApplicationToTalentPool)
	admin.Post("/applications/:id/resume", controllers.UploadApplicationResume)
	admin.Delete("/applications/:id", controllers.DeleteApplication)

	admin.Get("/sync-summary", controllers.GetAdminSyncSummary)

	admin.Get("/interviews", controllers.GetInterviews)
	admin.Post("/interviews", controllers.CreateInterview)

	admin.Get("/talent-pool", controllers.GetTalentPool)
	admin.Post("/talent-pool", controllers.AddToTalentPool)
	admin.Post("/talent-pool/import", controllers.ImportTalentPool)
	admin.Patch("/talent-pool/:id/availability", controllers.UpdateTalentPoolAvailability)
	admin.Get("/talent-pool/:id/notes", controllers.GetTalentPoolNotes)
	admin.Post("/talent-pool/:id/notes", controllers.AddTalentPoolNote)
	admin.Post("/talent-pool/:id/contact", controllers.ContactTalentPoolCandidate)
	admin.Delete("/talent-pool/:id", controllers.RemoveFromTalentPool)

	admin.Get("/internships", controllers.GetInternships)
	admin.Post("/internships", controllers.CreateInternship)
	admin.Post("/internships/invite-company", controllers.InviteInternshipCompany)
	admin.Get("/internships/:id/applications", controllers.GetInternshipApplications)
	admin.Put("/internships/:id", controllers.UpdateInternship)
	admin.Patch("/internships/:id/status", controllers.UpdateInternshipStatus)
	admin.Delete("/internships/:id", controllers.DeleteInternship)

	admin.Get("/analytics", controllers.GetAnalytics)

	admin.Get("/settings", controllers.GetSettings)
	admin.Put("/settings/:section", controllers.SaveSettingsSection)
	admin.Get("/settings/audit-logs", controllers.GetAuditLogs)
	admin.Get("/settings/security/export", controllers.ExportSecurityData)
	admin.Post("/settings/integrations/:id/test", controllers.TestIntegrationConnection)
	admin.Post("/settings/users", controllers.InviteWorkspaceUser)
	admin.Patch("/settings/users/:id", controllers.UpdateWorkspaceUser)
	admin.Delete("/settings/users/:id", controllers.DeleteWorkspaceUser)
}
