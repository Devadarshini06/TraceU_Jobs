package controllers

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/model"
)

// GetHrDashboard returns live recruitment KPIs, funnel, trends, sources, todos,
// tabbed tables (applications, requisitions, jobs, internships), and upcoming interviews for the HR portal.
func GetHrDashboard(c *fiber.Ctx) error {
	days := 30
	if raw := c.Query("days"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 && parsed <= 365 {
			days = parsed
		}
	}
	since := time.Now().AddDate(0, 0, -days)
	hrCompany, isHr := getEmployerCompany(c)
	companyFilter := companyMatchNames(hrCompany)

	var summary model.DashboardSummary
	type stageRow struct {
		Stage string
		Count int64
	}
	type trendRow struct {
		Day   string
		Total int64
		Hired int64
	}
	type sourceRow struct {
		Source string
		Count  int64
	}

	var (
		stageRows    []stageRow
		trendRows    []trendRow
		recentApps   []domain.Application
		pendingReqs  []domain.Requisition
		activeJobs   []domain.Job
		internships  []domain.Job
		upcoming     []domain.Interview
		sourceRows   []sourceRow
		todos        []domain.HrTodo
		wg           sync.WaitGroup
	)

	wg.Add(11)
	go func() {
		defer wg.Done()
		q := database.DB.Model(&domain.Requisition{}).Where("status IN ?", []string{"open", "pending"})
		if isHr {
			q = q.Where("LOWER(TRIM(company)) IN ?", companyFilter)
		}
		q.Count(&summary.OpenRequisitions)
	}()
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Interview{}).Where("scheduled_at >= ? AND status = ?", since, "scheduled").Count(&summary.Interviews)
	}()
	go func() {
		defer wg.Done()
		q := database.DB.Model(&domain.Job{}).Where("job_type = ? AND status IN ?", "internship", []string{"open", "published", "active"})
		if isHr {
			q = q.Where("LOWER(TRIM(company)) IN ?", companyFilter)
		}
		q.Count(&summary.Internships)
	}()
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Application{}).
			Select("stage, COUNT(*) as count").
			Where("applied_at >= ?", since).
			Group("stage").
			Scan(&stageRows)
	}()
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Application{}).
			Select("DATE(applied_at) as day, COUNT(*) as total, SUM(CASE WHEN stage = 'hired' THEN 1 ELSE 0 END) as hired").
			Where("applied_at >= ?", since).
			Group("DATE(applied_at)").
			Order("day ASC").
			Scan(&trendRows)
	}()
	go func() {
		defer wg.Done()
		q := database.DB.Preload("Candidate").Preload("Job").
			Order("applied_at DESC").
			Limit(5)
		if isHr {
			q = q.Joins("JOIN jobs ON jobs.id = applications.job_id").
				Where("LOWER(TRIM(jobs.company)) IN ?", companyFilter)
		}
		q.Find(&recentApps)
	}()
	go func() {
		defer wg.Done()
		q := database.DB.Where("status IN ?", []string{"pending", "open"}).
			Order("created_at DESC").
			Limit(5)
		if isHr {
			q = q.Where("LOWER(TRIM(company)) IN ?", companyFilter)
		}
		q.Find(&pendingReqs)
	}()
	go func() {
		defer wg.Done()
		q := database.DB.Where("job_type <> ? AND status IN ?", "internship", []string{"published", "open", "active"}).
			Order("created_at DESC").
			Limit(5)
		if isHr {
			q = q.Where("LOWER(TRIM(company)) IN ?", companyFilter)
		}
		q.Find(&activeJobs)
	}()
	go func() {
		defer wg.Done()
		q := database.DB.Where("job_type = ?", "internship").
			Order("created_at DESC").
			Limit(5)
		if isHr {
			q = q.Where("LOWER(TRIM(company)) IN ?", companyFilter)
		}
		q.Find(&internships)
	}()
	go func() {
		defer wg.Done()
		database.DB.Preload("Application.Candidate").Preload("Application.Job").
			Where("scheduled_at >= ? AND status = ?", time.Now().Add(-24*time.Hour), "scheduled").
			Order("scheduled_at ASC").
			Limit(5).
			Find(&upcoming)
	}()
	go func() {
		defer wg.Done()
		database.DB.Table("applications").
			Select("candidates.source as source, COUNT(applications.id) as count").
			Joins("JOIN candidates ON candidates.id = applications.candidate_id").
			Where("applications.applied_at >= ?", since).
			Group("candidates.source").
			Order("count DESC").
			Scan(&sourceRows)
	}()
	wg.Wait()

	database.DB.Order("id ASC").Limit(6).Find(&todos)

	stageMap := make(map[string]int64, len(stageRows))
	for _, r := range stageRows {
		stageMap[r.Stage] = r.Count
		summary.TotalApplications += r.Count
	}
	summary.Shortlisted = stageMap["shortlisted"]
	summary.Offers = stageMap["offered"]

	pipelineStages := make([]model.PipelineStageItem, 0, len(pipelineStageOrder))
	for _, stage := range pipelineStageOrder {
		cnt := stageMap[stage]
		pct := 0.0
		if summary.TotalApplications > 0 {
			pct = math.Round((float64(cnt)/float64(summary.TotalApplications))*1000) / 10
		}
		pipelineStages = append(pipelineStages, model.PipelineStageItem{
			Stage:      stage,
			Count:      cnt,
			Percentage: pct,
		})
	}

	pipelineTrend := make([]model.PipelineTrendPoint, 0, len(trendRows))
	for _, r := range trendRows {
		pipelineTrend = append(pipelineTrend, model.PipelineTrendPoint{
			Date:         r.Day,
			Applications: r.Total,
			Hires:        r.Hired,
		})
	}

	recentAppItems := make([]fiber.Map, 0, len(recentApps))
	for _, a := range recentApps {
		recentAppItems = append(recentAppItems, fiber.Map{
			"id":                   a.ID,
			"candidate_id":         a.CandidateID,
			"candidate_name":       a.Candidate.Name,
			"candidate_email":      a.Candidate.Email,
			"candidate_phone":      a.Candidate.Phone,
			"candidate_location":   a.Candidate.Location,
			"candidate_experience": a.Candidate.Experience,
			"candidate_skills":     a.Candidate.Skills,
			"candidate_source":     a.Candidate.Source,
			"candidate_resume_url": a.Candidate.ResumeURL,
			"role":                 a.Job.Title,
			"department":           a.Job.Department,
			"job_code":             fmt.Sprintf("JOB-%04d", a.JobID),
			"stage":                a.Stage,
			"match_score":          a.MatchScore,
			"applied_at":           a.AppliedAt,
		})
	}

	pendingReqItems := make([]fiber.Map, 0, len(pendingReqs))
	for _, r := range pendingReqs {
		code := r.Code
		if code == "" {
			code = fmt.Sprintf("REQ-%04d", r.ID)
		}
		pendingReqItems = append(pendingReqItems, fiber.Map{
			"id":         r.ID,
			"code":       code,
			"title":      r.Title,
			"department": r.Department,
			"openings":   r.Headcount,
			"priority":   "normal",
			"status":     r.Status,
			"created_at": r.CreatedAt,
		})
	}

	activeJobItems := make([]fiber.Map, 0, len(activeJobs))
	for _, j := range activeJobs {
		activeJobItems = append(activeJobItems, fiber.Map{
			"id":         j.ID,
			"code":       fmt.Sprintf("JOB-%04d", j.ID),
			"title":      j.Title,
			"department": j.Department,
			"location":   j.Location,
			"status":     j.Status,
			"views":      j.Views,
			"created_at": j.CreatedAt,
		})
	}

	internshipItems := make([]fiber.Map, 0, len(internships))
	for _, j := range internships {
		internshipItems = append(internshipItems, fiber.Map{
			"id":         j.ID,
			"code":       fmt.Sprintf("INT-%04d", j.ID),
			"title":      j.Title,
			"department": j.Department,
			"location":   j.Location,
			"status":     j.Status,
			"created_at": j.CreatedAt,
		})
	}

	upcomingItems := make([]model.UpcomingInterviewItem, 0, len(upcoming))
	for _, iv := range upcoming {
		upcomingItems = append(upcomingItems, model.UpcomingInterviewItem{
			ID:            iv.ID,
			CandidateName: iv.Application.Candidate.Name,
			Role:          iv.Application.Job.Title,
			ScheduledAt:   iv.ScheduledAt,
			Status:        iv.Status,
		})
	}

	sourceBreakdown := make([]model.SourceBreakdownItem, 0, len(sourceRows))
	for _, sr := range sourceRows {
		pct := 0.0
		if summary.TotalApplications > 0 {
			pct = math.Round((float64(sr.Count)/float64(summary.TotalApplications))*1000) / 10
		}
		sourceBreakdown = append(sourceBreakdown, model.SourceBreakdownItem{
			Source:     sr.Source,
			Count:      sr.Count,
			Percentage: pct,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "HR dashboard data retrieved successfully",
		Data: fiber.Map{
			"days":                   days,
			"summary":                summary,
			"pipeline_stages":        pipelineStages,
			"pipeline_trend":         pipelineTrend,
			"applications_by_source": sourceBreakdown,
			"recent_applications":    recentAppItems,
			"pending_requisitions":   pendingReqItems,
			"active_jobs":            activeJobItems,
			"internships":            internshipItems,
			"upcoming_interviews":    upcomingItems,
			"todos":                  todos,
		},
	})
}

// ToggleHrTodo toggles the checked state of an HR to-do item.
func ToggleHrTodo(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid to-do ID",
		})
	}

	var todo domain.HrTodo
	if err := database.DB.First(&todo, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "To-do item not found",
		})
	}

	todo.Checked = !todo.Checked
	database.DB.Save(&todo)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "To-do updated",
		Data:    todo,
	})
}

// CreateHrTodo creates a new HR dashboard to-do item.
func CreateHrTodo(c *fiber.Ctx) error {
	var req struct {
		Text  string `json:"text"`
		Color string `json:"color"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}
	text := strings.TrimSpace(req.Text)
	if text == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Task text is required",
		})
	}
	color := strings.TrimSpace(req.Color)
	if color == "" {
		color = "#8B5CF6"
	}
	todo := domain.HrTodo{
		Text:      text,
		Checked:   false,
		Color:     color,
		TargetURL: "/hr/applications",
	}
	if err := database.DB.Create(&todo).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create to-do item",
		})
	}
	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "To-do created",
		Data:    todo,
	})
}

// DeleteHrTodo removes an HR dashboard to-do item.
func DeleteHrTodo(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid to-do ID",
		})
	}
	database.DB.Delete(&domain.HrTodo{}, id)
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "To-do deleted",
	})
}

// UpdateHrApplicationStage updates an application's pipeline stage from the HR dashboard.
func UpdateHrApplicationStage(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid application ID",
		})
	}
	var req struct {
		Stage string `json:"stage"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}
	stage := strings.ToLower(strings.TrimSpace(req.Stage))
	allowed := map[string]bool{
		"applied": true, "screening": true, "shortlisted": true,
		"interview": true, "selected": true, "offered": true, "hired": true,
	}
	if !allowed[stage] {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Unsupported application stage",
		})
	}
	var app domain.Application
	if err := database.DB.First(&app, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	app.Stage = stage
	database.DB.Save(&app)
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Application stage updated",
		Data:    app,
	})
}
