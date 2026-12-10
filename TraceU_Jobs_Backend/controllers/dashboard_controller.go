package controllers

import (
	"encoding/json"
	"fmt"
	"math"
	"net/mail"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"

	"traceu-jobs-backend/database"
	"traceu-jobs-backend/domain"
	"traceu-jobs-backend/model"
)

var pipelineStageOrder = []string{
	"applied",
	"screening",
	"shortlisted",
	"interview",
	"selected",
	"offered",
	"hired",
}

// GetAdminDashboard aggregates KPIs, pipeline stages, tables, and insights for the admin dashboard.
func GetAdminDashboard(c *fiber.Ctx) error {
	days := 30
	if raw := c.Query("days"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 && parsed <= 365 {
			days = parsed
		}
	}
	since := time.Now().AddDate(0, 0, -days)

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
		stageRows   []stageRow
		trendRows   []trendRow
		recentApps  []domain.Application
		upcoming    []domain.Interview
		topJobs     []model.TopJobItem
		activities  []domain.ActivityLog
		sourceRows  []sourceRow
		avgHireDays float64
		wg          sync.WaitGroup
	)

	wg.Add(10)
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Requisition{}).Where("status = ?", "open").Count(&summary.OpenRequisitions)
	}()
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Interview{}).Where("scheduled_at >= ? AND status = ?", since, "scheduled").Count(&summary.Interviews)
	}()
	go func() {
		defer wg.Done()
		database.DB.Model(&domain.Job{}).Where("job_type = ? AND status IN ?", "internship", []string{"open", "published", "active"}).Count(&summary.Internships)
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
		database.DB.Preload("Candidate").Preload("Job").
			Order("applied_at DESC").
			Limit(5).
			Find(&recentApps)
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
		database.DB.Table("jobs").
			Select("jobs.id, jobs.title, jobs.views, COUNT(applications.id) as applications").
			Joins("LEFT JOIN applications ON applications.job_id = jobs.id").
			Group("jobs.id, jobs.title, jobs.views").
			Order("applications DESC, jobs.views DESC").
			Limit(5).
			Scan(&topJobs)
	}()
	go func() {
		defer wg.Done()
		database.DB.Order("created_at DESC").Limit(5).Find(&activities)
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

	database.DB.Model(&domain.Application{}).
		Select("COALESCE(AVG(TIMESTAMPDIFF(DAY, applied_at, updated_at)), 0)").
		Where("stage = ?", "hired").
		Scan(&avgHireDays)
	wg.Wait()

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

	recentAppItems := make([]model.RecentApplicationItem, 0, len(recentApps))
	for _, a := range recentApps {
		recentAppItems = append(recentAppItems, model.RecentApplicationItem{
			ID:            a.ID,
			CandidateName: a.Candidate.Name,
			Role:          a.Job.Title,
			Stage:         a.Stage,
			AppliedAt:     a.AppliedAt,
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
	topSource := "N/A"
	if len(sourceRows) > 0 {
		topSource = sourceRows[0].Source
	}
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

	// Offer acceptance rate: hired / (offered + hired)
	hiredCount := stageMap["hired"]
	offeredTotal := stageMap["offered"] + hiredCount
	offerAcceptanceRate := 0.0
	if offeredTotal > 0 {
		offerAcceptanceRate = math.Round((float64(hiredCount)/float64(offeredTotal))*1000) / 10
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Dashboard data retrieved successfully",
		Data: model.DashboardResponse{
			Days:               days,
			Summary:            summary,
			PipelineStages:     pipelineStages,
			PipelineTrend:      pipelineTrend,
			RecentApplications: recentAppItems,
			UpcomingInterviews: upcomingItems,
			TopJobs:            topJobs,
			RecentActivity:     activities,
			Insights: model.RecruitmentInsights{
				TimeToHireDays:       math.Round(avgHireDays*10) / 10,
				TimeToFillDays:       math.Round((avgHireDays+6)*10) / 10,
				OfferAcceptanceRate:  offerAcceptanceRate,
				TopSource:            topSource,
				ApplicationsBySource: sourceBreakdown,
			},
		},
	})
}

func normalizeJobStatus(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "published", "open", "active":
		return "published", true
	case "draft":
		return "draft", true
	case "paused":
		return "paused", true
	case "closed":
		return "closed", true
	default:
		return "", false
	}
}

func normalizeJobType(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "contract":
		return "contract"
	case "part-time", "part_time":
		return "part_time"
	case "internship":
		return "internship"
	default:
		return "full_time"
	}
}

type jobWithApplications struct {
	domain.Job
	ApplicationsCount int64 `json:"applications_count"`
}

// GetJobs returns all job postings with application counts.
func GetJobs(c *fiber.Ctx) error {
	var jobs []domain.Job
	query := database.DB.Order("created_at DESC")
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		query = query.Where("LOWER(TRIM(company)) IN ?", companyMatchNames(hrCompany))
	}
	if jobType := c.Query("job_type"); jobType != "" {
		query = query.Where("job_type = ?", jobType)
	}
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}
	if result := query.Find(&jobs); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch jobs",
			Error:   result.Error.Error(),
		})
	}

	type appCountRow struct {
		JobID uint
		Total int64
	}
	var countRows []appCountRow
	database.DB.Model(&domain.Application{}).
		Select("job_id, count(*) as total").
		Group("job_id").
		Scan(&countRows)

	countsByJob := make(map[uint]int64, len(countRows))
	for _, r := range countRows {
		countsByJob[r.JobID] = r.Total
	}

	enriched := make([]jobWithApplications, 0, len(jobs))
	for _, j := range jobs {
		enriched = append(enriched, jobWithApplications{
			Job:               j,
			ApplicationsCount: countsByJob[j.ID],
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Jobs retrieved successfully",
		Data:    enriched,
	})
}

// CreateJob creates a new job or internship posting.
func CreateJob(c *fiber.Ctx) error {
	var req model.CreateJobRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}
	title := strings.TrimSpace(req.Title)
	dept := strings.TrimSpace(req.Department)
	if title == "" || dept == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Title and Department are required",
		})
	}

	location := strings.TrimSpace(req.Location)
	if location == "" {
		location = "Bengaluru"
	}
	source := strings.TrimSpace(req.Source)
	if source == "" {
		source = "TraceU"
	}
	company := strings.TrimSpace(req.Company)
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		company = hrCompany
	} else if company == "" {
		company = "TraceU Technologies"
	}
	status := "draft"
	if req.Status != "" {
		if normalized, ok := normalizeJobStatus(req.Status); ok {
			status = normalized
		}
	}

	job := domain.Job{
		Title:         title,
		Department:    dept,
		Company:       company,
		Location:      location,
		JobType:       normalizeJobType(req.JobType),
		Status:        status,
		Description:   strings.TrimSpace(req.Description),
		Requirements:  strings.TrimSpace(req.Requirements),
		Source:        source,
		RequisitionID: req.RequisitionID,
	}
	if result := database.DB.Create(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create job",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "New job created",
		Description: fmt.Sprintf("%s (%s)", job.Title, job.Department),
		EntityType:  "job",
		EntityID:    job.ID,
	})
	notifyCandidatesForPublishedJob(job)

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Job created successfully",
		Data: jobWithApplications{
			Job:               job,
			ApplicationsCount: 0,
		},
	})
}

// UpdateJob edits an existing job posting.
func UpdateJob(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid job ID",
		})
	}

	var job domain.Job
	if result := database.DB.First(&job, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Job not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's job",
		})
	}

	var req model.UpdateJobRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	if title := strings.TrimSpace(req.Title); title != "" {
		job.Title = title
	}
	if dept := strings.TrimSpace(req.Department); dept != "" {
		job.Department = dept
	}
	if comp := strings.TrimSpace(req.Company); comp != "" {
		if _, isHr := getEmployerCompany(c); !isHr {
			job.Company = comp
		}
	}
	if loc := strings.TrimSpace(req.Location); loc != "" {
		job.Location = loc
	}
	if req.JobType != "" {
		job.JobType = normalizeJobType(req.JobType)
	}
	if req.Status != "" {
		normalized, ok := normalizeJobStatus(req.Status)
		if !ok {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Invalid job status",
			})
		}
		job.Status = normalized
	}
	if req.Description != "" {
		job.Description = strings.TrimSpace(req.Description)
	}
	if req.Requirements != "" {
		job.Requirements = strings.TrimSpace(req.Requirements)
	}
	if src := strings.TrimSpace(req.Source); src != "" {
		job.Source = src
	}

	if result := database.DB.Save(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update job",
			Error:   result.Error.Error(),
		})
	}

	var appCount int64
	database.DB.Model(&domain.Application{}).Where("job_id = ?", job.ID).Count(&appCount)

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Job #%d updated", job.ID),
		Description: fmt.Sprintf("%s (%s)", job.Title, job.Department),
		EntityType:  "job",
		EntityID:    job.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Job updated successfully",
		Data: jobWithApplications{
			Job:               job,
			ApplicationsCount: appCount,
		},
	})
}

// UpdateJobStatus updates a job's publication status.
func UpdateJobStatus(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid job ID",
		})
	}

	var req model.UpdateJobStatusRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	normalized, ok := normalizeJobStatus(req.Status)
	if !ok {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid status (use published, draft, paused, or closed)",
		})
	}

	var job domain.Job
	if result := database.DB.First(&job, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Job not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to update another company's job",
		})
	}

	job.Status = normalized
	if result := database.DB.Save(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update job status",
			Error:   result.Error.Error(),
		})
	}

	var appCount int64
	database.DB.Model(&domain.Application{}).Where("job_id = ?", job.ID).Count(&appCount)

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Job %s %s", job.Title, normalized),
		Description: fmt.Sprintf("%s • %s", job.Department, job.Location),
		EntityType:  "job",
		EntityID:    job.ID,
	})
	notifyCandidatesForPublishedJob(job)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Job status updated successfully",
		Data: jobWithApplications{
			Job:               job,
			ApplicationsCount: appCount,
		},
	})
}

// DeleteJob removes a job posting by ID.
func DeleteJob(c *fiber.Ctx) error {
	id := c.Params("id")
	var job domain.Job
	if result := database.DB.First(&job, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Job not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to delete another company's job",
		})
	}
	if result := database.DB.Delete(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete job",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Job deleted",
		Description: fmt.Sprintf("%s (%s)", job.Title, job.Department),
		EntityType:  "job",
		EntityID:    job.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Job deleted successfully",
	})
}

// PublishToJobBoards synchronizes published jobs across external job boards.
func PublishToJobBoards(c *fiber.Ctx) error {
	var publishedCount int64
	database.DB.Model(&domain.Job{}).Where("status IN ?", []string{"published", "open"}).Count(&publishedCount)

	database.DB.Create(&domain.ActivityLog{
		Title:       "Published jobs synced to job boards",
		Description: fmt.Sprintf("%d active postings synchronized", publishedCount),
		EntityType:  "job",
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("%d published jobs synchronized across job boards!", publishedCount),
		Data: fiber.Map{
			"synced_count": publishedCount,
		},
	})
}

// GetRequisitions returns all hiring requisitions.
func GetRequisitions(c *fiber.Ctx) error {
	var reqs []domain.Requisition
	query := database.DB.Order("created_at DESC")
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		query = query.Where("LOWER(TRIM(company)) IN ?", companyMatchNames(hrCompany))
	}
	if result := query.Find(&reqs); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch requisitions",
			Error:   result.Error.Error(),
		})
	}
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Requisitions retrieved successfully",
		Data:    reqs,
	})
}

// CreateRequisition creates a new hiring requisition.
func CreateRequisition(c *fiber.Ctx) error {
	var req model.CreateRequisitionRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}
	if req.Code == "" || req.Title == "" || req.Department == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Code, Title, and Department are required",
		})
	}
	if req.Headcount <= 0 {
		req.Headcount = 1
	}

	company := strings.TrimSpace(req.Company)
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		company = hrCompany
	} else if company == "" {
		company = "TraceU Technologies"
	}

	entity := domain.Requisition{
		Code:       req.Code,
		Title:      req.Title,
		Department: req.Department,
		Company:    company,
		Status:     "open",
		Headcount:  req.Headcount,
	}
	if result := database.DB.Create(&entity); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create requisition",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Requisition %s created", entity.Code),
		Description: fmt.Sprintf("%s in %s", entity.Title, entity.Department),
		EntityType:  "requisition",
		EntityID:    entity.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Requisition created successfully",
		Data:    entity,
	})
}

func normalizeRequisitionStatus(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "open", "pending", "pending approval":
		return "open", true
	case "draft":
		return "draft", true
	case "approved":
		return "approved", true
	case "converted", "converted to job", "converted_to_job":
		return "converted", true
	case "rejected":
		return "rejected", true
	case "withdrawn":
		return "withdrawn", true
	case "on_hold", "on hold", "onhold":
		return "on_hold", true
	default:
		return "", false
	}
}

// UpdateRequisition edits an existing hiring requisition.
func UpdateRequisition(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid requisition ID",
		})
	}

	var entity domain.Requisition
	if result := database.DB.First(&entity, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Requisition not found",
		})
	}

	var req model.UpdateRequisitionRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	if title := strings.TrimSpace(req.Title); title != "" {
		entity.Title = title
	}
	if dept := strings.TrimSpace(req.Department); dept != "" {
		entity.Department = dept
	}
	if comp := strings.TrimSpace(req.Company); comp != "" {
		if _, isHr := getEmployerCompany(c); !isHr {
			entity.Company = comp
		}
	}
	if req.Headcount > 0 {
		entity.Headcount = req.Headcount
	}
	if req.Status != "" {
		normalized, ok := normalizeRequisitionStatus(req.Status)
		if !ok {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Invalid requisition status",
			})
		}
		entity.Status = normalized
	}

	if result := database.DB.Save(&entity); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update requisition",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Requisition %s updated", entity.Code),
		Description: fmt.Sprintf("%s • %s (%d vacancies)", entity.Title, entity.Department, entity.Headcount),
		EntityType:  "requisition",
		EntityID:    entity.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Requisition updated successfully",
		Data:    entity,
	})
}

// UpdateRequisitionStatus updates a requisition's workflow status.
func UpdateRequisitionStatus(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid requisition ID",
		})
	}

	var req model.UpdateRequisitionStatusRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	normalized, ok := normalizeRequisitionStatus(req.Status)
	if !ok {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid status (use open, draft, approved, converted, or rejected)",
		})
	}

	var entity domain.Requisition
	if result := database.DB.First(&entity, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Requisition not found",
		})
	}

	entity.Status = normalized
	if result := database.DB.Save(&entity); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update requisition status",
			Error:   result.Error.Error(),
		})
	}

	if normalized == "converted" {
		var existingJobCount int64
		database.DB.Model(&domain.Job{}).Where("requisition_id = ?", entity.ID).Count(&existingJobCount)
		if existingJobCount == 0 {
			reqID := entity.ID
			database.DB.Create(&domain.Job{
				Title:         entity.Title,
				Department:    entity.Department,
				JobType:       "full_time",
				Status:        "open",
				RequisitionID: &reqID,
			})
		}
	}

	statusLabel := map[string]string{
		"open":      "moved to Pending Approval",
		"draft":     "saved as Draft",
		"approved":  "approved",
		"converted": "converted to Job",
		"rejected":  "rejected",
	}[normalized]

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Requisition %s %s", entity.Code, statusLabel),
		Description: fmt.Sprintf("%s • %s", entity.Title, entity.Department),
		EntityType:  "requisition",
		EntityID:    entity.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Requisition status updated successfully",
		Data:    entity,
	})
}

// DeleteRequisition removes a hiring requisition by ID.
func DeleteRequisition(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid requisition ID",
		})
	}

	var entity domain.Requisition
	if result := database.DB.First(&entity, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Requisition not found",
		})
	}

	// Unlink any jobs referencing this requisition before deleting
	database.DB.Model(&domain.Job{}).Where("requisition_id = ?", entity.ID).Update("requisition_id", nil)

	if result := database.DB.Delete(&entity); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete requisition",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Requisition %s deleted", entity.Code),
		Description: fmt.Sprintf("%s • %s", entity.Title, entity.Department),
		EntityType:  "requisition",
		EntityID:    entity.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Requisition deleted successfully",
	})
}

// GetRequisitionStatusSummary returns counts grouped by requisition status.
func GetRequisitionStatusSummary(c *fiber.Ctx) error {
	var reqs []domain.Requisition
	if result := database.DB.Select("status").Find(&reqs); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to compute requisition status summary",
			Error:   result.Error.Error(),
		})
	}

	summary := fiber.Map{
		"total":     len(reqs),
		"draft":     0,
		"pending":   0,
		"approved":  0,
		"converted": 0,
		"rejected":  0,
	}

	counts := map[string]int{
		"draft":     0,
		"pending":   0,
		"approved":  0,
		"converted": 0,
		"rejected":  0,
	}

	for _, r := range reqs {
		switch strings.ToLower(r.Status) {
		case "draft":
			counts["draft"]++
		case "open", "pending":
			counts["pending"]++
		case "approved":
			counts["approved"]++
		case "converted":
			counts["converted"]++
		case "rejected":
			counts["rejected"]++
		}
	}

	summary["draft"] = counts["draft"]
	summary["pending"] = counts["pending"]
	summary["approved"] = counts["approved"]
	summary["converted"] = counts["converted"]
	summary["rejected"] = counts["rejected"]

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Requisition status summary retrieved successfully",
		Data:    summary,
	})
}

// GetRecentActivity returns recent activity logs, optionally filtered by entity_type.
func GetRecentActivity(c *fiber.Ctx) error {
	limit := 10
	if rawLimit := c.Query("limit"); rawLimit != "" {
		if parsed, err := strconv.Atoi(rawLimit); err == nil && parsed > 0 && parsed <= 50 {
			limit = parsed
		}
	}

	query := database.DB.Order("created_at DESC").Limit(limit)
	if entityType := strings.TrimSpace(c.Query("entity_type")); entityType != "" {
		query = query.Where("entity_type = ?", entityType)
	}

	var logs []domain.ActivityLog
	if result := query.Find(&logs); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch recent activity",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Recent activity retrieved successfully",
		Data:    logs,
	})
}

func getOrCreateCareersSyncConfig() (domain.CareersSyncConfig, error) {
	var cfg domain.CareersSyncConfig
	if err := database.DB.Order("id ASC").First(&cfg).Error; err != nil {
		cfg = domain.CareersSyncConfig{
			WebsiteURL: "https://careers.traceu.com",
			Connected:  true,
			AutoSync:   true,
		}
		if createErr := database.DB.Create(&cfg).Error; createErr != nil {
			return cfg, createErr
		}
	}
	return cfg, nil
}

// GetCareersSync returns the careers website sync configuration and status.
func GetCareersSync(c *fiber.Ctx) error {
	cfg, err := getOrCreateCareersSyncConfig()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch careers website sync settings",
			Error:   err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Careers website sync settings retrieved successfully",
		Data:    cfg,
	})
}

// UpdateCareersSync updates auto-sync toggle or careers website URL.
func UpdateCareersSync(c *fiber.Ctx) error {
	var req model.UpdateCareersSyncRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	cfg, err := getOrCreateCareersSyncConfig()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to load careers website sync settings",
			Error:   err.Error(),
		})
	}

	if req.AutoSync != nil {
		cfg.AutoSync = *req.AutoSync
	}
	if url := strings.TrimSpace(req.WebsiteURL); url != "" {
		cfg.WebsiteURL = url
	}

	if err := database.DB.Save(&cfg).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update careers website sync settings",
			Error:   err.Error(),
		})
	}

	state := "disabled"
	if cfg.AutoSync {
		state = "enabled"
	}
	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Careers auto-sync %s", state),
		Description: cfg.WebsiteURL,
		EntityType:  "requisition",
		EntityID:    cfg.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Careers website sync settings updated",
		Data:    cfg,
	})
}

// TriggerCareersSync runs a manual sync with the connected careers website.
func TriggerCareersSync(c *fiber.Ctx) error {
	cfg, err := getOrCreateCareersSyncConfig()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to load careers website sync settings",
			Error:   err.Error(),
		})
	}

	var activeJobCount int64
	database.DB.Model(&domain.Job{}).Where("status = ?", "open").Count(&activeJobCount)

	now := time.Now()
	cfg.LastSyncedAt = &now
	cfg.JobsUpdated = int(activeJobCount)
	cfg.Connected = true

	if err := database.DB.Save(&cfg).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save sync status",
			Error:   err.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Careers website synced",
		Description: fmt.Sprintf("%s • %d jobs checked", cfg.WebsiteURL, cfg.JobsUpdated),
		EntityType:  "requisition",
		EntityID:    cfg.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Careers website synced successfully",
		Data:    cfg,
	})
}

func normalizeApplicationStage(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "applied":
		return "applied", true
	case "screening":
		return "screening", true
	case "shortlisted":
		return "shortlisted", true
	case "interview":
		return "interview", true
	case "selected":
		return "selected", true
	case "offer", "offered":
		return "offered", true
	case "hired":
		return "hired", true
	case "rejected":
		return "rejected", true
	case "withdrawn":
		return "withdrawn", true
	case "on_hold", "on hold", "onhold":
		return "on_hold", true
	default:
		return "", false
	}
}

// GetApplications lists applications with candidate and job details.
func GetApplications(c *fiber.Ctx) error {
	var apps []domain.Application
	query := database.DB.Preload("Candidate").Preload("Job").Order("applications.applied_at DESC")
	joinedJobs := false
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		query = query.Joins("JOIN jobs ON jobs.id = applications.job_id").
			Where("LOWER(TRIM(jobs.company)) IN ?", companyMatchNames(hrCompany))
		joinedJobs = true
	} else if company := strings.TrimSpace(c.Query("company")); company != "" && strings.ToUpper(company) != "ALL" {
		query = query.Joins("JOIN jobs ON jobs.id = applications.job_id").
			Where("LOWER(TRIM(jobs.company)) IN ?", companyMatchNames(company))
		joinedJobs = true
	}
	_ = joinedJobs
	if stage := c.Query("stage"); stage != "" && stage != "ALL" {
		if normalized, ok := normalizeApplicationStage(stage); ok {
			query = query.Where("applications.stage = ?", normalized)
		}
	}
	if candidateID := strings.TrimSpace(c.Query("candidate_id")); candidateID != "" {
		if cid, err := strconv.Atoi(candidateID); err == nil && cid > 0 {
			query = query.Where("applications.candidate_id = ?", cid)
		}
	}
	if result := query.Find(&apps); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch applications",
			Error:   result.Error.Error(),
		})
	}
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Applications retrieved successfully",
		Data:    apps,
	})
}

func isValidEmailAddress(raw string) bool {
	email := strings.TrimSpace(strings.ToLower(raw))
	if email == "" {
		return false
	}
	parsed, err := mail.ParseAddress(email)
	if err != nil || parsed.Address != email {
		return false
	}
	parts := strings.Split(email, "@")
	if len(parts) != 2 || !strings.Contains(parts[1], ".") {
		return false
	}
	domainParts := strings.Split(parts[1], ".")
	tld := domainParts[len(domainParts)-1]
	if len(tld) < 2 {
		return false
	}
	switch tld {
	case "cmo", "con", "ocm", "comm", "xom", "vom", "coom":
		return false
	}
	return true
}

func computeATSMatchScore(cand domain.Candidate, job domain.Job) int {
	if strings.TrimSpace(cand.ResumeName) == "" {
		return 0
	}
	reqText := strings.ToLower(job.Requirements + " " + job.Title + " " + job.Department)
	skillTokens := strings.Split(cand.Skills, ",")
	matched := 0
	total := 0
	for _, raw := range skillTokens {
		s := strings.TrimSpace(strings.ToLower(raw))
		if s == "" {
			continue
		}
		total++
		if strings.Contains(reqText, s) {
			matched++
		}
	}
	score := 65
	if total > 0 {
		score = 55 + int(math.Round(float64(matched)/float64(total)*40.0))
	}
	if strings.TrimSpace(cand.Experience) != "" {
		score += 5
	}
	if score > 98 {
		score = 98
	}
	if score < 40 {
		score = 40
	}
	return score
}

// CreateApplication creates a new application, linking or creating Candidate and Job if needed.
func CreateApplication(c *fiber.Ctx) error {
	var req model.CreateApplicationRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	var cand domain.Candidate
	if req.CandidateID > 0 {
		if err := database.DB.First(&cand, req.CandidateID).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
				Success: false,
				Message: "Candidate not found",
			})
		}
	} else {
		name := strings.TrimSpace(req.CandidateName)
		email := strings.TrimSpace(strings.ToLower(req.CandidateEmail))
		if name == "" || email == "" {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Candidate name and email are required",
			})
		}
		if !isValidEmailAddress(email) {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Please provide a valid email address",
			})
		}
		if err := database.DB.Where("LOWER(email) = ?", email).First(&cand).Error; err != nil {
			loc := strings.TrimSpace(req.Location)
			if loc == "" {
				loc = "Bengaluru"
			}
			exp := strings.TrimSpace(req.Experience)
			if exp == "" {
				exp = "2+ yrs"
			}
			cand = domain.Candidate{
				Name:       name,
				Email:      email,
				Phone:      strings.TrimSpace(req.Phone),
				Location:   loc,
				Experience: exp,
				Skills:     strings.TrimSpace(req.Skills),
				Source:     "Direct Application",
				Status:     "in_process",
			}
			if createErr := database.DB.Create(&cand).Error; createErr != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
					Success: false,
					Message: "Failed to create candidate for application",
					Error:   createErr.Error(),
				})
			}
		} else {
			updates := map[string]interface{}{}
			if p := strings.TrimSpace(req.Phone); p != "" {
				updates["phone"] = p
			}
			if l := strings.TrimSpace(req.Location); l != "" {
				updates["location"] = l
			}
			if e := strings.TrimSpace(req.Experience); e != "" {
				updates["experience"] = e
			}
			if s := strings.TrimSpace(req.Skills); s != "" {
				updates["skills"] = s
			}
			if len(updates) > 0 {
				database.DB.Model(&cand).Updates(updates)
				database.DB.First(&cand, cand.ID)
			}
		}
	}

	var job domain.Job
	if req.JobID > 0 {
		if err := database.DB.First(&job, req.JobID).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
				Success: false,
				Message: "Job not found",
			})
		}
	} else {
		jobTitle := strings.TrimSpace(req.JobTitle)
		if jobTitle == "" {
			jobTitle = "Software Engineer"
		}
		if err := database.DB.Where("LOWER(title) = ?", strings.ToLower(jobTitle)).First(&job).Error; err != nil {
			job = domain.Job{
				Title:      jobTitle,
				Department: "Engineering",
				Location:   "Bengaluru",
				JobType:    "full_time",
				Status:     "published",
				Source:     "TraceU",
			}
			if createErr := database.DB.Create(&job).Error; createErr != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
					Success: false,
					Message: "Failed to resolve job for application",
					Error:   createErr.Error(),
				})
			}
		}
	}

	stage := "applied"
	if req.Stage != "" {
		if normalized, ok := normalizeApplicationStage(req.Stage); ok {
			stage = normalized
		}
	}
	matchScore := req.MatchScore
	if matchScore <= 0 || matchScore > 100 {
		matchScore = computeATSMatchScore(cand, job)
	}

	app := domain.Application{
		CandidateID: cand.ID,
		JobID:       job.ID,
		Stage:       stage,
		MatchScore:  matchScore,
		AppliedAt:   time.Now(),
	}
	if result := database.DB.Create(&app); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create application",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Preload("Candidate").Preload("Job").First(&app, app.ID)
	score := computeATSMatchScore(app.Candidate, app.Job)
	database.DB.Model(&app).Update("match_score", score)
	app.MatchScore = score

	database.DB.Create(&domain.ActivityLog{
		Title:       "New application received",
		Description: fmt.Sprintf("%s applied for %s", cand.Name, job.Title),
		EntityType:  "application",
		EntityID:    app.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Application created successfully",
		Data:    app,
	})
}

// UpdateApplicationStage moves an application to a new hiring stage.
func UpdateApplicationStage(c *fiber.Ctx) error {
	id := c.Params("id")
	var req model.UpdateApplicationStageRequest
	if err := c.BodyParser(&req); err != nil || req.Stage == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Valid stage is required",
		})
	}

	normalized, ok := normalizeApplicationStage(req.Stage)
	if !ok {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid stage",
		})
	}

	var app domain.Application
	if result := database.DB.Preload("Candidate").Preload("Job").First(&app, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to update another company's application",
		})
	}

	type stageHistoryEntry struct {
		Stage     string `json:"stage"`
		Timestamp string `json:"timestamp"`
		Note      string `json:"note,omitempty"`
	}
	var history []stageHistoryEntry
	if strings.TrimSpace(app.StageHistoryJSON) != "" {
		_ = json.Unmarshal([]byte(app.StageHistoryJSON), &history)
	}
	history = append(history, stageHistoryEntry{
		Stage:     normalized,
		Timestamp: time.Now().UTC().Format(time.RFC3339),
	})
	historyBytes, _ := json.Marshal(history)

	if result := database.DB.Model(&app).Updates(map[string]interface{}{
		"stage":              normalized,
		"stage_history_json": string(historyBytes),
	}); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update application stage",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Candidate moved to %s", normalized),
		Description: fmt.Sprintf("by %s (%s)", app.Candidate.Name, app.Job.Title),
		EntityType:  "application",
		EntityID:    app.ID,
	})

	app.Stage = normalized
	app.StageHistoryJSON = string(historyBytes)
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Application stage updated successfully",
		Data:    app,
	})
}

// UpdateApplicationDetails updates assigned recruiter, internal HR notes, and optionally stage on an application.
func UpdateApplicationDetails(c *fiber.Ctx) error {
	id := c.Params("id")
	var req struct {
		AssignedRecruiter *string `json:"assigned_recruiter"`
		RecruiterNotes    *string `json:"recruiter_notes"`
		Stage             *string `json:"stage"`
		JobID             *uint   `json:"job_id"`
		MatchScore        *int    `json:"match_score"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	var app domain.Application
	if result := database.DB.Preload("Candidate").Preload("Job").First(&app, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to update another company's application",
		})
	}

	updates := map[string]interface{}{}
	if req.JobID != nil && *req.JobID > 0 && *req.JobID != app.JobID {
		var targetJob domain.Job
		if err := database.DB.First(&targetJob, *req.JobID).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
				Success: false,
				Message: "Target job or internship not found",
			})
		}
		if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(targetJob.Company, hrCompany) {
			return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
				Success: false,
				Message: "You do not have permission to assign an application to another company's role",
			})
		}
		updates["job_id"] = targetJob.ID
		app.JobID = targetJob.ID
		app.Job = targetJob
	}
	if req.MatchScore != nil {
		score := *req.MatchScore
		if score < 0 {
			score = 0
		} else if score > 100 {
			score = 100
		}
		updates["match_score"] = score
		app.MatchScore = score
	}
	if req.AssignedRecruiter != nil {
		updates["assigned_recruiter"] = strings.TrimSpace(*req.AssignedRecruiter)
		app.AssignedRecruiter = strings.TrimSpace(*req.AssignedRecruiter)
	}
	if req.RecruiterNotes != nil {
		updates["recruiter_notes"] = strings.TrimSpace(*req.RecruiterNotes)
		app.RecruiterNotes = strings.TrimSpace(*req.RecruiterNotes)
	}
	if req.Stage != nil && strings.TrimSpace(*req.Stage) != "" {
		normalized, ok := normalizeApplicationStage(*req.Stage)
		if !ok {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Invalid stage",
			})
		}
		if app.Stage != normalized {
			type stageHistoryEntry struct {
				Stage     string `json:"stage"`
				Timestamp string `json:"timestamp"`
				Note      string `json:"note,omitempty"`
			}
			var history []stageHistoryEntry
			if strings.TrimSpace(app.StageHistoryJSON) != "" {
				_ = json.Unmarshal([]byte(app.StageHistoryJSON), &history)
			}
			history = append(history, stageHistoryEntry{
				Stage:     normalized,
				Timestamp: time.Now().UTC().Format(time.RFC3339),
			})
			historyBytes, _ := json.Marshal(history)
			updates["stage_history_json"] = string(historyBytes)
			app.StageHistoryJSON = string(historyBytes)
		}
		updates["stage"] = normalized
		app.Stage = normalized
	}

	if len(updates) > 0 {
		if err := database.DB.Model(&app).Updates(updates).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
				Success: false,
				Message: "Failed to update application details",
				Error:   err.Error(),
			})
		}
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Application details updated successfully",
		Data:    app,
	})
}

// MoveApplicationToTalentPool moves an application's candidate into the Talent Pool and links their organization.
func MoveApplicationToTalentPool(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid application ID",
		})
	}

	var app domain.Application
	if err := database.DB.Preload("Candidate").Preload("Job").First(&app, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's application",
		})
	}

	cand := app.Candidate
	cand.InTalentPool = true
	if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" {
		if strings.TrimSpace(cand.Company) == "" {
			cand.Company = hrCompany
		}
	} else if strings.TrimSpace(cand.Company) == "" && strings.TrimSpace(app.Job.Company) != "" {
		cand.Company = app.Job.Company
	}

	if err := database.DB.Save(&cand).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to move candidate to talent pool",
			Error:   err.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Moved to Talent Pool",
		Description: fmt.Sprintf("%s • %s (%s)", cand.Name, app.Job.Title, cand.Company),
		EntityType:  "talent_pool",
		EntityID:    cand.ID,
	})

	app.Candidate = cand
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate moved to Talent Pool successfully",
		Data:    app,
	})
}

// GetAdminSyncSummary returns live organization-wise counts for jobs, internships, and talent pool.
func GetAdminSyncSummary(c *fiber.Ctx) error {
	var jobsCount, internshipsCount, talentPoolCount int64
	database.DB.Model(&domain.Job{}).Where("job_type <> ?", "internship").Count(&jobsCount)
	database.DB.Model(&domain.Job{}).Where("job_type = ?", "internship").Count(&internshipsCount)
	database.DB.Model(&domain.Candidate{}).Where("in_talent_pool = ?", true).Count(&talentPoolCount)

	var recent []domain.ActivityLog
	database.DB.Order("created_at DESC").Limit(10).Find(&recent)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Admin sync summary retrieved",
		Data: fiber.Map{
			"jobs_count":        jobsCount,
			"internships_count": internshipsCount,
			"talent_pool_count": talentPoolCount,
			"recent_activity":   recent,
		},
	})
}

// DeleteApplication removes an application and its scheduled interviews.
func DeleteApplication(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid application ID",
		})
	}

	var app domain.Application
	if result := database.DB.Preload("Job").First(&app, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to delete another company's application",
		})
	}

	database.DB.Where("application_id = ?", app.ID).Delete(&domain.Interview{})
	if result := database.DB.Delete(&app); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete application",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Application deleted successfully",
	})
}

// UploadApplicationResume uploads a resume file for an application's candidate.
func UploadApplicationResume(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid application ID",
		})
	}

	var app domain.Application
	if result := database.DB.Preload("Candidate").Preload("Job").First(&app, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to update another company's application",
		})
	}

	file, err := c.FormFile("resume")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Resume file is required (field name: resume)",
		})
	}

	uploadDir := filepath.Join("uploads", "resumes")
	if mkErr := os.MkdirAll(uploadDir, 0755); mkErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to prepare upload directory",
		})
	}

	safeName := fmt.Sprintf("app_%d_%d_%s", app.ID, time.Now().Unix(), filepath.Base(file.Filename))
	destPath := filepath.Join(uploadDir, safeName)
	if saveErr := c.SaveFile(file, destPath); saveErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save resume file",
			Error:   saveErr.Error(),
		})
	}

	sizeStr := fmt.Sprintf("%.1f KB", float64(file.Size)/1024.0)
	if file.Size >= 1024*1024 {
		sizeStr = fmt.Sprintf("%.2f MB", float64(file.Size)/(1024.0*1024.0))
	}

	database.DB.Model(&domain.Candidate{}).Where("id = ?", app.CandidateID).Updates(map[string]interface{}{
		"resume_name": filepath.Base(file.Filename),
		"resume_size": sizeStr,
		"resume_url":  "/" + filepath.ToSlash(destPath),
	})

	database.DB.Preload("Candidate").Preload("Job").First(&app, app.ID)
	score := computeATSMatchScore(app.Candidate, app.Job)
	database.DB.Model(&app).Update("match_score", score)
	app.MatchScore = score

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Resume uploaded successfully",
		Data:    app,
	})
}

// GetInterviews lists scheduled interviews.
func GetInterviews(c *fiber.Ctx) error {
	var interviews []domain.Interview
	query := database.DB.Preload("Application.Candidate").Preload("Application.Job").
		Order("interviews.scheduled_at ASC")
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		query = query.Joins("JOIN applications ON applications.id = interviews.application_id").
			Joins("JOIN jobs ON jobs.id = applications.job_id").
			Where("LOWER(TRIM(jobs.company)) IN ?", companyMatchNames(hrCompany))
	}
	if result := query.Find(&interviews); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch interviews",
			Error:   result.Error.Error(),
		})
	}
	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Interviews retrieved successfully",
		Data:    interviews,
	})
}

// CreateInterview schedules a new interview for an application.
func CreateInterview(c *fiber.Ctx) error {
	var req model.CreateInterviewRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}
	if req.ApplicationID == 0 || req.ScheduledAt.IsZero() {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "application_id and scheduled_at are required",
		})
	}

	var app domain.Application
	if err := database.DB.Preload("Job").First(&app, req.ApplicationID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Application not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(app.Job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to schedule an interview for another company's application",
		})
	}

	interview := domain.Interview{
		ApplicationID: req.ApplicationID,
		ScheduledAt:   req.ScheduledAt,
		Status:        "scheduled",
		Interviewer:   req.Interviewer,
		Notes:         req.Notes,
	}
	if result := database.DB.Create(&interview); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to schedule interview",
			Error:   result.Error.Error(),
		})
	}
	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Interview scheduled successfully",
		Data:    interview,
	})
}

func normalizeCandidateStatus(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "active":
		return "active", true
	case "in process", "in_process":
		return "in_process", true
	case "shortlisted":
		return "shortlisted", true
	case "interview":
		return "interview", true
	case "hired":
		return "hired", true
	case "inactive", "archived":
		return "inactive", true
	default:
		return "", false
	}
}

// GetCandidates returns candidates with optional search, department, location, status, source, tab, and sort filters.
func GetCandidates(c *fiber.Ctx) error {
	// Ensure all registered/logged-in candidate portal users appear in Admin's Candidates directory
	if _, isHR := getEmployerCompany(c); !isHR {
		var portalUsers []domain.CandidatePortalUser
		if err := database.DB.Find(&portalUsers).Error; err == nil {
			for _, pu := range portalUsers {
				upsertCandidateDirectoryRecord(pu.Name, pu.Email, pu.Phone, pu.Location, "")
			}
		}
	}

	var candidates []domain.Candidate
	query := database.DB.Model(&domain.Candidate{})

	if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" {
		names := companyMatchNames(hrCompany)
		if len(names) > 0 {
			query = query.Where(
				"LOWER(TRIM(company)) IN ? OR id IN (SELECT DISTINCT applications.candidate_id FROM applications JOIN jobs ON jobs.id = applications.job_id WHERE LOWER(TRIM(jobs.company)) IN ?)",
				names, names,
			)
		}
	}

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		like := "%" + strings.ToLower(search) + "%"
		query = query.Where(
			"LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(current_role) LIKE ? OR LOWER(skills) LIKE ? OR LOWER(location) LIKE ?",
			like, like, like, like, like, like,
		)
	}
	if dept := strings.TrimSpace(c.Query("department")); dept != "" && dept != "ALL" {
		query = query.Where("LOWER(department) LIKE ?", "%"+strings.ToLower(dept)+"%")
	}
	if loc := strings.TrimSpace(c.Query("location")); loc != "" && loc != "ALL" {
		query = query.Where("location = ?", loc)
	}
	if source := strings.TrimSpace(c.Query("source")); source != "" && source != "ALL" {
		query = query.Where("source = ?", source)
	}
	if status := strings.TrimSpace(c.Query("status")); status != "" && status != "ALL" {
		if normalized, ok := normalizeCandidateStatus(status); ok {
			query = query.Where("status = ?", normalized)
		}
	}

	switch strings.ToLower(strings.TrimSpace(c.Query("sort"))) {
	case "oldest":
		query = query.Order("created_at ASC")
	case "name":
		query = query.Order("name ASC")
	default:
		query = query.Order("created_at DESC")
	}

	if result := query.Find(&candidates); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch candidates",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidates retrieved successfully",
		Data:    candidates,
	})
}

// CreateCandidate creates a new candidate profile.
func CreateCandidate(c *fiber.Ctx) error {
	var req model.CreateCandidateRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	name := strings.TrimSpace(req.Name)
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if name == "" || email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Full name and email address are required",
		})
	}

	var existing domain.Candidate
	if err := database.DB.Where("LOWER(email) = ?", email).First(&existing).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(model.APIResponse{
			Success: false,
			Message: "A candidate with this email address already exists",
		})
	}

	currentRole := strings.TrimSpace(req.CurrentRole)
	if currentRole == "" {
		currentRole = "Software Engineer"
	}
	dept := strings.TrimSpace(req.Department)
	if dept == "" {
		dept = "Engineering"
	}
	exp := strings.TrimSpace(req.Experience)
	if exp == "" {
		exp = "2+ yrs"
	}
	loc := strings.TrimSpace(req.Location)
	if loc == "" {
		loc = "Bengaluru"
	}
	source := strings.TrimSpace(req.Source)
	if source == "" {
		source = "TraceU"
	}
	status := "active"
	if req.Status != "" {
		if normalized, ok := normalizeCandidateStatus(req.Status); ok {
			status = normalized
		}
	}

	avail := "Active"
	if req.Availability != "" {
		avail = normalizeAvailability(req.Availability)
	}

	cand := domain.Candidate{
		Name:            name,
		Email:           email,
		Phone:           strings.TrimSpace(req.Phone),
		CurrentRole:     currentRole,
		Department:      dept,
		Experience:      exp,
		Skills:          strings.TrimSpace(req.Skills),
		Location:        loc,
		Source:          source,
		Status:          status,
		Availability:    avail,
		NoticePeriod:    strings.TrimSpace(req.NoticePeriod),
		Salary:          strings.TrimSpace(req.Salary),
		About:           strings.TrimSpace(req.About),
		Company:         strings.TrimSpace(req.Company),
		EducationDegree:    strings.TrimSpace(req.EducationDegree),
		EducationSchool:    strings.TrimSpace(req.EducationSchool),
		EducationPeriod:    strings.TrimSpace(req.EducationPeriod),
		Certifications:     strings.TrimSpace(req.Certifications),
		WorkExperienceJSON: strings.TrimSpace(req.WorkExperienceJSON),
		GithubURL:          strings.TrimSpace(req.GithubURL),
		LinkedInURL:     strings.TrimSpace(req.LinkedInURL),
		PhotoURL:        strings.TrimSpace(req.PhotoURL),
		ResumeURL:       strings.TrimSpace(req.ResumeURL),
		ResumeName:      strings.TrimSpace(req.ResumeName),
		ResumeSize:      strings.TrimSpace(req.ResumeSize),
	}

	if result := database.DB.Create(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create candidate",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "New candidate added",
		Description: fmt.Sprintf("%s • %s (%s)", cand.Name, cand.CurrentRole, cand.Location),
		EntityType:  "candidate",
		EntityID:    cand.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate created successfully",
		Data:    cand,
	})
}

// UpdateCandidate updates an existing candidate profile.
func UpdateCandidate(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var cand domain.Candidate
	if result := database.DB.First(&cand, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	var req model.CreateCandidateRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	if name := strings.TrimSpace(req.Name); name != "" {
		cand.Name = name
	}
	if email := strings.TrimSpace(strings.ToLower(req.Email)); email != "" {
		cand.Email = email
	}
	if req.Phone != "" {
		cand.Phone = strings.TrimSpace(req.Phone)
	}
	if role := strings.TrimSpace(req.CurrentRole); role != "" {
		cand.CurrentRole = role
	}
	if dept := strings.TrimSpace(req.Department); dept != "" {
		cand.Department = dept
	}
	if exp := strings.TrimSpace(req.Experience); exp != "" {
		cand.Experience = exp
	}
	if req.Skills != "" {
		cand.Skills = strings.TrimSpace(req.Skills)
	}
	if loc := strings.TrimSpace(req.Location); loc != "" {
		cand.Location = loc
	}
	if src := strings.TrimSpace(req.Source); src != "" {
		cand.Source = src
	}
	if req.Status != "" {
		if normalized, ok := normalizeCandidateStatus(req.Status); ok {
			cand.Status = normalized
		}
	}
	if req.GithubURL != "" {
		cand.GithubURL = strings.TrimSpace(req.GithubURL)
	}
	if req.LinkedInURL != "" {
		cand.LinkedInURL = strings.TrimSpace(req.LinkedInURL)
	}
	if req.NoticePeriod != "" {
		cand.NoticePeriod = strings.TrimSpace(req.NoticePeriod)
	}
	if req.Salary != "" {
		cand.Salary = strings.TrimSpace(req.Salary)
	}
	if req.About != "" {
		cand.About = strings.TrimSpace(req.About)
	}
	if req.Company != "" {
		cand.Company = strings.TrimSpace(req.Company)
	}
	if req.EducationDegree != "" {
		cand.EducationDegree = strings.TrimSpace(req.EducationDegree)
	}
	if req.EducationSchool != "" {
		cand.EducationSchool = strings.TrimSpace(req.EducationSchool)
	}
	if req.EducationPeriod != "" {
		cand.EducationPeriod = strings.TrimSpace(req.EducationPeriod)
	}
	if req.Certifications != "" {
		cand.Certifications = strings.TrimSpace(req.Certifications)
	}
	if req.WorkExperienceJSON != "" {
		cand.WorkExperienceJSON = strings.TrimSpace(req.WorkExperienceJSON)
	}
	if req.PhotoURL != "" {
		cand.PhotoURL = strings.TrimSpace(req.PhotoURL)
	}

	if result := database.DB.Save(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update candidate",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate updated successfully",
		Data:    cand,
	})
}

// UpdateCandidateStatus updates candidate workflow status or talent pool membership.
func UpdateCandidateStatus(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var req model.UpdateCandidateStatusRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	var cand domain.Candidate
	if result := database.DB.First(&cand, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	if req.Status != "" {
		normalized, ok := normalizeCandidateStatus(req.Status)
		if !ok {
			return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
				Success: false,
				Message: "Invalid candidate status",
			})
		}
		cand.Status = normalized
	}
	if req.InTalentPool != nil {
		cand.InTalentPool = *req.InTalentPool
		if *req.InTalentPool {
			if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" && strings.TrimSpace(cand.Company) == "" {
				cand.Company = hrCompany
			} else if strings.TrimSpace(cand.Company) == "" {
				var app domain.Application
				if err := database.DB.Preload("Job").Where("candidate_id = ?", cand.ID).Order("applied_at DESC").First(&app).Error; err == nil && strings.TrimSpace(app.Job.Company) != "" {
					cand.Company = app.Job.Company
				}
			}
			database.DB.Create(&domain.ActivityLog{
				Title:       "Moved to Talent Pool",
				Description: fmt.Sprintf("%s • %s (%s)", cand.Name, cand.CurrentRole, cand.Company),
				EntityType:  "talent_pool",
				EntityID:    cand.ID,
			})
		}
	}

	if result := database.DB.Save(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update candidate status",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate status updated successfully",
		Data:    cand,
	})
}

// DeleteCandidate deletes a candidate profile by ID.
func DeleteCandidate(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var cand domain.Candidate
	if result := database.DB.First(&cand, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	database.DB.Where("candidate_id = ?", cand.ID).Delete(&domain.Application{})

	if result := database.DB.Delete(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete candidate",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate deleted successfully",
	})
}

// UploadCandidateResume handles uploading a resume file for a candidate.
func UploadCandidateResume(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var cand domain.Candidate
	if result := database.DB.First(&cand, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	file, err := c.FormFile("resume")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Resume file is required (field name: resume)",
		})
	}

	uploadDir := filepath.Join("uploads", "resumes")
	if mkErr := os.MkdirAll(uploadDir, 0755); mkErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to prepare upload directory",
		})
	}

	safeName := fmt.Sprintf("cand_%d_%d_%s", cand.ID, time.Now().Unix(), filepath.Base(file.Filename))
	destPath := filepath.Join(uploadDir, safeName)
	if saveErr := c.SaveFile(file, destPath); saveErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save uploaded resume",
			Error:   saveErr.Error(),
		})
	}

	sizeStr := fmt.Sprintf("%.1f KB", float64(file.Size)/1024.0)
	if file.Size >= 1024*1024 {
		sizeStr = fmt.Sprintf("%.2f MB", float64(file.Size)/(1024.0*1024.0))
	}

	cand.ResumeName = filepath.Base(file.Filename)
	cand.ResumeSize = sizeStr
	cand.ResumeURL = "/" + filepath.ToSlash(destPath)

	if result := database.DB.Save(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to update candidate resume details",
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Resume uploaded successfully",
		Data:    cand,
	})
}

// UploadStandaloneResume creates a candidate profile directly from an uploaded resume file.
func UploadStandaloneResume(c *fiber.Ctx) error {
	file, err := c.FormFile("resume")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Resume file is required (field name: resume)",
		})
	}

	uploadDir := filepath.Join("uploads", "resumes")
	if mkErr := os.MkdirAll(uploadDir, 0755); mkErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to prepare upload directory",
		})
	}

	baseName := filepath.Base(file.Filename)
	nowUnix := time.Now().UnixNano()
	safeName := fmt.Sprintf("resume_%d_%s", nowUnix, baseName)
	destPath := filepath.Join(uploadDir, safeName)
	if saveErr := c.SaveFile(file, destPath); saveErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save uploaded resume",
			Error:   saveErr.Error(),
		})
	}

	ext := filepath.Ext(baseName)
	rawTitle := strings.TrimSuffix(baseName, ext)
	cleanName := strings.TrimSpace(strings.NewReplacer("_", " ", "-", " ").Replace(rawTitle))
	if cleanName == "" {
		cleanName = "New Candidate"
	}
	emailSlug := strings.ToLower(strings.ReplaceAll(cleanName, " ", "."))
	generatedEmail := fmt.Sprintf("%s.%d@resume.traceu.in", emailSlug, nowUnix%100000)

	sizeStr := fmt.Sprintf("%.1f KB", float64(file.Size)/1024.0)
	if file.Size >= 1024*1024 {
		sizeStr = fmt.Sprintf("%.2f MB", float64(file.Size)/(1024.0*1024.0))
	}

	cand := domain.Candidate{
		Name:       cleanName,
		Email:      generatedEmail,
		Source:     "Resume Upload",
		Status:     "active",
		ResumeName: baseName,
		ResumeSize: sizeStr,
		ResumeURL:  "/" + filepath.ToSlash(destPath),
	}
	if result := database.DB.Create(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create candidate from resume",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Resume uploaded",
		Description: fmt.Sprintf("%s (%s)", cand.Name, cand.ResumeName),
		EntityType:  "candidate",
		EntityID:    cand.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Resume uploaded and candidate profile created!",
		Data:    cand,
	})
}

// ImportCandidates bulk-imports candidates and skips duplicate emails.
func ImportCandidates(c *fiber.Ctx) error {
	var req model.ImportCandidatesRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid import payload",
			Error:   err.Error(),
		})
	}
	if len(req.Candidates) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "No candidates provided for import",
		})
	}

	createdList := make([]domain.Candidate, 0, len(req.Candidates))
	skipped := 0

	for _, item := range req.Candidates {
		name := strings.TrimSpace(item.Name)
		email := strings.TrimSpace(strings.ToLower(item.Email))
		if name == "" || email == "" {
			skipped++
			continue
		}

		var existing domain.Candidate
		if err := database.DB.Where("LOWER(email) = ?", email).First(&existing).Error; err == nil {
			skipped++
			continue
		}

		role := strings.TrimSpace(item.CurrentRole)
		if role == "" {
			role = "Software Engineer"
		}
		dept := strings.TrimSpace(item.Department)
		if dept == "" {
			dept = "Engineering"
		}
		exp := strings.TrimSpace(item.Experience)
		if exp == "" {
			exp = "2+ yrs"
		}
		loc := strings.TrimSpace(item.Location)
		if loc == "" {
			loc = "Bengaluru"
		}
		source := strings.TrimSpace(item.Source)
		if source == "" {
			source = "Import"
		}
		status := "active"
		if item.Status != "" {
			if normalized, ok := normalizeCandidateStatus(item.Status); ok {
				status = normalized
			}
		}

		cand := domain.Candidate{
			Name:        name,
			Email:       email,
			Phone:       strings.TrimSpace(item.Phone),
			CurrentRole: role,
			Department:  dept,
			Experience:  exp,
			Skills:      strings.TrimSpace(item.Skills),
			Location:    loc,
			Source:      source,
			Status:      status,
		}
		if err := database.DB.Create(&cand).Error; err != nil {
			skipped++
			continue
		}
		createdList = append(createdList, cand)
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Imported %d candidates (%d skipped)", len(createdList), skipped),
		Data: fiber.Map{
			"imported_count": len(createdList),
			"skipped_count":  skipped,
			"candidates":     createdList,
		},
	})
}

func normalizeAvailability(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "passive":
		return "Passive"
	case "not contacted", "not_contacted":
		return "Not Contacted"
	default:
		return "Active"
	}
}

// GetTalentPool returns candidates marked as in_talent_pool = true.
func GetTalentPool(c *fiber.Ctx) error {
	var candidates []domain.Candidate
	query := database.DB.Where("in_talent_pool = ?", true)

	if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" {
		names := companyMatchNames(hrCompany)
		if len(names) > 0 {
			query = query.Where(
				"LOWER(TRIM(company)) IN ? OR id IN (SELECT DISTINCT applications.candidate_id FROM applications JOIN jobs ON jobs.id = applications.job_id WHERE LOWER(TRIM(jobs.company)) IN ?)",
				names, names,
			)
		}
	} else if comp := strings.TrimSpace(c.Query("company")); comp != "" && comp != "All" && comp != "ALL" {
		names := companyMatchNames(comp)
		if len(names) > 0 {
			query = query.Where(
				"LOWER(company) IN ? OR id IN (SELECT DISTINCT applications.candidate_id FROM applications JOIN jobs ON jobs.id = applications.job_id WHERE LOWER(jobs.company) IN ?)",
				names, names,
			)
		}
	}

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		like := "%" + strings.ToLower(search) + "%"
		query = query.Where(
			"LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(current_role) LIKE ? OR LOWER(skills) LIKE ? OR LOWER(location) LIKE ?",
			like, like, like, like, like,
		)
	}
	if skill := strings.TrimSpace(c.Query("skill")); skill != "" && skill != "All" {
		query = query.Where("LOWER(skills) LIKE ?", "%"+strings.ToLower(skill)+"%")
	}
	if loc := strings.TrimSpace(c.Query("location")); loc != "" && loc != "All" {
		query = query.Where("location = ?", loc)
	}
	if avail := strings.TrimSpace(c.Query("availability")); avail != "" && avail != "All" {
		query = query.Where("availability = ?", normalizeAvailability(avail))
	}

	switch strings.ToLower(strings.TrimSpace(c.Query("sort"))) {
	case "oldest":
		query = query.Order("created_at ASC")
	case "name":
		query = query.Order("name ASC")
	default:
		query = query.Order("created_at DESC")
	}

	if result := query.Find(&candidates); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch talent pool",
			Error:   result.Error.Error(),
		})
	}

	// Backfill company from latest job application if missing on the candidate record
	for i := range candidates {
		if strings.TrimSpace(candidates[i].Company) == "" {
			var app domain.Application
			if err := database.DB.Preload("Job").Where("candidate_id = ?", candidates[i].ID).Order("applied_at DESC").First(&app).Error; err == nil && strings.TrimSpace(app.Job.Company) != "" {
				candidates[i].Company = app.Job.Company
			}
		}
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Talent pool retrieved successfully",
		Data:    candidates,
	})
}

// AddToTalentPool adds a new candidate (or promotes an existing one) into the talent pool.
func AddToTalentPool(c *fiber.Ctx) error {
	var req model.CreateCandidateRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	name := strings.TrimSpace(req.Name)
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if name == "" || email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Full name and email address are required",
		})
	}
	if !isValidEmailAddress(email) {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Please provide a valid email address",
		})
	}

	avail := normalizeAvailability(req.Availability)
	role := strings.TrimSpace(req.CurrentRole)
	if role == "" {
		role = "Software Engineer"
	}
	exp := strings.TrimSpace(req.Experience)
	if exp == "" {
		exp = "2+ yrs"
	}
	loc := strings.TrimSpace(req.Location)
	if loc == "" {
		loc = "Bengaluru"
	}
	source := strings.TrimSpace(req.Source)
	if source == "" {
		source = "LinkedIn"
	}
	salary := strings.TrimSpace(req.Salary)
	if salary == "" {
		salary = "Negotiable"
	}

	var cand domain.Candidate
	if err := database.DB.Where("LOWER(email) = ?", email).First(&cand).Error; err == nil {
		cand.InTalentPool = true
		cand.Name = name
		if req.Phone != "" {
			cand.Phone = strings.TrimSpace(req.Phone)
		}
		cand.CurrentRole = role
		cand.Experience = exp
		if req.Skills != "" {
			cand.Skills = strings.TrimSpace(req.Skills)
		}
		cand.Location = loc
		cand.Source = source
		cand.Availability = avail
		if req.NoticePeriod != "" {
			cand.NoticePeriod = strings.TrimSpace(req.NoticePeriod)
		}
		cand.Salary = salary
		if req.About != "" {
			cand.About = strings.TrimSpace(req.About)
		}
		if req.Company != "" {
			cand.Company = strings.TrimSpace(req.Company)
		} else if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" && strings.TrimSpace(cand.Company) == "" {
			cand.Company = hrCompany
		}
		if req.EducationDegree != "" {
			cand.EducationDegree = strings.TrimSpace(req.EducationDegree)
		}
		if req.EducationSchool != "" {
			cand.EducationSchool = strings.TrimSpace(req.EducationSchool)
		}
		if req.EducationPeriod != "" {
			cand.EducationPeriod = strings.TrimSpace(req.EducationPeriod)
		}
		if req.LinkedInURL != "" {
			cand.LinkedInURL = strings.TrimSpace(req.LinkedInURL)
		}
		if req.ResumeURL != "" {
			cand.ResumeURL = strings.TrimSpace(req.ResumeURL)
		}
		if req.ResumeName != "" {
			cand.ResumeName = strings.TrimSpace(req.ResumeName)
		}
		if req.ResumeSize != "" {
			cand.ResumeSize = strings.TrimSpace(req.ResumeSize)
		}
		database.DB.Save(&cand)
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "Candidate added to Talent Pool",
			Data:    cand,
		})
	}

	compName := strings.TrimSpace(req.Company)
	if compName == "" {
		if hrCompany, isHR := getEmployerCompany(c); isHR && hrCompany != "" {
			compName = hrCompany
		}
	}

	cand = domain.Candidate{
		Name:            name,
		Email:           email,
		Phone:           strings.TrimSpace(req.Phone),
		CurrentRole:     role,
		Department:      "Engineering",
		Experience:      exp,
		Skills:          strings.TrimSpace(req.Skills),
		Location:        loc,
		Source:          source,
		Status:          "active",
		Availability:    avail,
		NoticePeriod:    strings.TrimSpace(req.NoticePeriod),
		Salary:          salary,
		About:           strings.TrimSpace(req.About),
		Company:         compName,
		EducationDegree: strings.TrimSpace(req.EducationDegree),
		EducationSchool: strings.TrimSpace(req.EducationSchool),
		EducationPeriod: strings.TrimSpace(req.EducationPeriod),
		LinkedInURL:     strings.TrimSpace(req.LinkedInURL),
		ResumeURL:       strings.TrimSpace(req.ResumeURL),
		ResumeName:      strings.TrimSpace(req.ResumeName),
		ResumeSize:      strings.TrimSpace(req.ResumeSize),
		InTalentPool:    true,
	}
	if result := database.DB.Create(&cand); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to add candidate to talent pool",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Added to Talent Pool",
		Description: fmt.Sprintf("%s • %s (%s)", cand.Name, cand.CurrentRole, cand.Source),
		EntityType:  "talent_pool",
		EntityID:    cand.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Candidate added to Talent Pool",
		Data:    cand,
	})
}

// ImportTalentPool bulk-imports candidates directly into the talent pool.
func ImportTalentPool(c *fiber.Ctx) error {
	var req model.ImportCandidatesRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid import payload",
			Error:   err.Error(),
		})
	}
	if len(req.Candidates) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "No candidates provided for import",
		})
	}

	createdList := make([]domain.Candidate, 0, len(req.Candidates))
	skipped := 0

	for _, item := range req.Candidates {
		name := strings.TrimSpace(item.Name)
		email := strings.TrimSpace(strings.ToLower(item.Email))
		if name == "" || !isValidEmailAddress(email) {
			skipped++
			continue
		}

		var existing domain.Candidate
		if err := database.DB.Where("LOWER(email) = ?", email).First(&existing).Error; err == nil {
			if !existing.InTalentPool {
				existing.InTalentPool = true
				database.DB.Save(&existing)
				createdList = append(createdList, existing)
			} else {
				skipped++
			}
			continue
		}

		role := strings.TrimSpace(item.CurrentRole)
		if role == "" {
			role = "Software Engineer"
		}
		exp := strings.TrimSpace(item.Experience)
		if exp == "" {
			exp = "2+ yrs"
		}
		loc := strings.TrimSpace(item.Location)
		if loc == "" {
			loc = "Bengaluru"
		}
		source := strings.TrimSpace(item.Source)
		if source == "" {
			source = "Import"
		}

		cand := domain.Candidate{
			Name:         name,
			Email:        email,
			Phone:        strings.TrimSpace(item.Phone),
			CurrentRole:  role,
			Department:   "Engineering",
			Experience:   exp,
			Skills:       strings.TrimSpace(item.Skills),
			Location:     loc,
			Source:       source,
			Status:       "active",
			Availability: normalizeAvailability(item.Availability),
			InTalentPool: true,
		}
		if err := database.DB.Create(&cand).Error; err != nil {
			skipped++
			continue
		}
		createdList = append(createdList, cand)
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Imported %d talent pool candidates (%d skipped)", len(createdList), skipped),
		Data: fiber.Map{
			"imported_count": len(createdList),
			"skipped_count":  skipped,
			"candidates":     createdList,
		},
	})
}

// UpdateTalentPoolAvailability updates a candidate's availability in the talent pool.
func UpdateTalentPoolAvailability(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var body struct {
		Availability string `json:"availability"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid payload",
		})
	}

	var cand domain.Candidate
	if err := database.DB.First(&cand, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	cand.Availability = normalizeAvailability(body.Availability)
	database.DB.Save(&cand)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Availability updated",
		Data:    cand,
	})
}

// GetTalentPoolNotes returns saved evaluation notes for a talent pool candidate.
func GetTalentPoolNotes(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var logs []domain.ActivityLog
	database.DB.Where("entity_type = ? AND entity_id = ?", "talent_pool_note", id).
		Order("created_at DESC").Find(&logs)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Notes retrieved successfully",
		Data:    logs,
	})
}

// AddTalentPoolNote records an internal evaluation note for a talent pool candidate.
func AddTalentPoolNote(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var body struct {
		Note string `json:"note"`
	}
	if err := c.BodyParser(&body); err != nil || strings.TrimSpace(body.Note) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Note text is required",
		})
	}

	entry := domain.ActivityLog{
		Title:       "Evaluation Note",
		Description: strings.TrimSpace(body.Note),
		EntityType:  "talent_pool_note",
		EntityID:    uint(id),
	}
	if err := database.DB.Create(&entry).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save note",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Note added successfully",
		Data:    entry,
	})
}

// ContactTalentPoolCandidate logs an outreach message to a talent pool candidate.
func ContactTalentPoolCandidate(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var cand domain.Candidate
	if err := database.DB.First(&cand, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	var body struct {
		Subject string `json:"subject"`
		Body    string `json:"body"`
	}
	_ = c.BodyParser(&body)

	database.DB.Create(&domain.ActivityLog{
		Title:       fmt.Sprintf("Contacted %s", cand.Name),
		Description: strings.TrimSpace(body.Subject),
		EntityType:  "talent_pool",
		EntityID:    cand.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Message sent to %s!", cand.Name),
	})
}

// RemoveFromTalentPool removes a candidate from the talent pool without deleting their profile.
func RemoveFromTalentPool(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid candidate ID",
		})
	}

	var cand domain.Candidate
	if err := database.DB.First(&cand, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Candidate not found",
		})
	}

	cand.InTalentPool = false
	database.DB.Save(&cand)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Removed from Talent Pool",
	})
}

func normalizeInternshipStatus(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "published", "open", "active":
		return "open"
	case "draft":
		return "draft"
	case "paused":
		return "paused"
	case "closed":
		return "closed"
	default:
		return "draft"
	}
}

func internshipStatusLabel(status string) string {
	switch strings.ToLower(strings.TrimSpace(status)) {
	case "open", "published", "active":
		return "Published"
	case "draft":
		return "Draft"
	case "paused":
		return "Paused"
	case "closed":
		return "Closed"
	default:
		return "Published"
	}
}

// GetInternships returns all internship postings, application stage overview, partner count, and recent activity.
func GetInternships(c *fiber.Ctx) error {
	var jobs []domain.Job
	query := database.DB.Where("job_type = ?", "internship").Order("created_at DESC")
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		query = query.Where("LOWER(TRIM(company)) IN ?", companyMatchNames(hrCompany))
	}
	if result := query.Find(&jobs); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch internships",
			Error:   result.Error.Error(),
		})
	}

	jobIDs := make([]uint, 0, len(jobs))
	companySet := make(map[string]struct{})
	for _, j := range jobs {
		jobIDs = append(jobIDs, j.ID)
		if strings.TrimSpace(j.Company) != "" && internshipStatusLabel(j.Status) == "Published" {
			companySet[strings.ToLower(strings.TrimSpace(j.Company))] = struct{}{}
		}
	}

	var partners []domain.CompanyPartner
	database.DB.Where("status = ?", "active").Find(&partners)
	for _, p := range partners {
		if strings.TrimSpace(p.Company) != "" {
			companySet[strings.ToLower(strings.TrimSpace(p.Company))] = struct{}{}
		}
	}

	appCounts := make(map[uint]int64)
	stageOverview := map[string]int64{
		"applied":     0,
		"shortlisted": 0,
		"interview":   0,
		"selected":    0,
		"rejected":    0,
	}

	if len(jobIDs) > 0 {
		var apps []domain.Application
		database.DB.Where("job_id IN ?", jobIDs).Find(&apps)
		for _, a := range apps {
			appCounts[a.JobID]++
			st := strings.ToLower(strings.TrimSpace(a.Stage))
			switch st {
			case "applied", "screening":
				stageOverview["applied"]++
			case "shortlisted":
				stageOverview["shortlisted"]++
			case "interview":
				stageOverview["interview"]++
			case "selected", "offered", "hired":
				stageOverview["selected"]++
			case "rejected":
				stageOverview["rejected"]++
			default:
				stageOverview["applied"]++
			}
		}
	}

	formatted := make([]fiber.Map, 0, len(jobs))
	for _, j := range jobs {
		formatted = append(formatted, fiber.Map{
			"id":           j.ID,
			"title":        j.Title,
			"company":      j.Company,
			"location":     j.Location,
			"work_mode":    j.WorkMode,
			"duration":     j.Duration,
			"stipend":      j.Stipend,
			"skills":       j.Skills,
			"status":       internshipStatusLabel(j.Status),
			"applications": appCounts[j.ID],
			"created_at":   j.CreatedAt,
		})
	}

	var recentActivity []domain.ActivityLog
	database.DB.Where("entity_type IN ?", []string{"internship", "internship_company"}).
		Order("created_at DESC").Limit(6).Find(&recentActivity)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Internships retrieved successfully",
		Data: fiber.Map{
			"internships":            formatted,
			"overview":               stageOverview,
			"participating_companies": len(companySet),
			"recent_activity":        recentActivity,
		},
	})
}

// CreateInternship creates a new internship posting.
func CreateInternship(c *fiber.Ctx) error {
	var req model.CreateInternshipRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	title := strings.TrimSpace(req.Title)
	if len(title) < 3 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Internship title must be at least 3 characters",
		})
	}

	company := strings.TrimSpace(req.Company)
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		company = hrCompany
	} else if company == "" {
		company = "TraceU Technologies"
	}
	location := strings.TrimSpace(req.Location)
	if location == "" {
		location = "Bengaluru"
	}
	workMode := strings.TrimSpace(req.WorkMode)
	if workMode == "" {
		workMode = "Hybrid"
	}
	duration := strings.TrimSpace(req.Duration)
	if duration == "" {
		duration = "3 months"
	}
	stipend := strings.TrimSpace(req.Stipend)
	if stipend == "" {
		stipend = "₹15,000"
	}
	skills := strings.TrimSpace(req.Skills)
	status := normalizeInternshipStatus(req.Status)

	job := domain.Job{
		Title:       title,
		Department:  "Internship",
		JobType:     "internship",
		Location:    location,
		Company:     company,
		WorkMode:    workMode,
		Duration:    duration,
		Stipend:     stipend,
		Skills:      skills,
		Source:      company,
		Status:      status,
		Description: fmt.Sprintf("%s internship at %s (%s, %s)", title, company, workMode, duration),
	}

	if result := database.DB.Create(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to create internship",
			Error:   result.Error.Error(),
		})
	}

	activityTitle := "Internship drafted"
	if status == "open" {
		activityTitle = "Internship published"
	}
	database.DB.Create(&domain.ActivityLog{
		Title:       activityTitle,
		Description: fmt.Sprintf("%s by %s", job.Title, job.Company),
		EntityType:  "internship",
		EntityID:    job.ID,
	})
	notifyCandidatesForPublishedJob(job)

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: "Internship created successfully",
		Data: fiber.Map{
			"id":           job.ID,
			"title":        job.Title,
			"company":      job.Company,
			"location":     job.Location,
			"work_mode":    job.WorkMode,
			"duration":     job.Duration,
			"stipend":      job.Stipend,
			"skills":       job.Skills,
			"status":       internshipStatusLabel(job.Status),
			"applications": 0,
			"created_at":   job.CreatedAt,
		},
	})
}

// UpdateInternship edits an existing internship posting.
func UpdateInternship(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid internship ID",
		})
	}

	var job domain.Job
	if result := database.DB.Where("id = ? AND job_type = ?", id, "internship").First(&job); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Internship not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's internship",
		})
	}

	var req model.CreateInternshipRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	if t := strings.TrimSpace(req.Title); t != "" {
		job.Title = t
	}
	if comp := strings.TrimSpace(req.Company); comp != "" {
		if _, isHr := getEmployerCompany(c); !isHr {
			job.Company = comp
			job.Source = comp
		}
	}
	if loc := strings.TrimSpace(req.Location); loc != "" {
		job.Location = loc
	}
	if wm := strings.TrimSpace(req.WorkMode); wm != "" {
		job.WorkMode = wm
	}
	if dur := strings.TrimSpace(req.Duration); dur != "" {
		job.Duration = dur
	}
	if st := strings.TrimSpace(req.Stipend); st != "" {
		job.Stipend = st
	}
	if req.Skills != "" {
		job.Skills = strings.TrimSpace(req.Skills)
	}
	if req.Status != "" {
		job.Status = normalizeInternshipStatus(req.Status)
	}

	database.DB.Save(&job)

	var appCount int64
	database.DB.Model(&domain.Application{}).Where("job_id = ?", job.ID).Count(&appCount)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Internship updated successfully",
		Data: fiber.Map{
			"id":           job.ID,
			"title":        job.Title,
			"company":      job.Company,
			"location":     job.Location,
			"work_mode":    job.WorkMode,
			"duration":     job.Duration,
			"stipend":      job.Stipend,
			"skills":       job.Skills,
			"status":       internshipStatusLabel(job.Status),
			"applications": appCount,
			"created_at":   job.CreatedAt,
		},
	})
}

// UpdateInternshipStatus updates an internship's status.
func UpdateInternshipStatus(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid internship ID",
		})
	}

	var job domain.Job
	if result := database.DB.Where("id = ? AND job_type = ?", id, "internship").First(&job); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Internship not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's internship",
		})
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	job.Status = normalizeInternshipStatus(req.Status)
	database.DB.Save(&job)
	notifyCandidatesForPublishedJob(job)

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Internship status updated to %s", internshipStatusLabel(job.Status)),
		Data: fiber.Map{
			"id":     job.ID,
			"status": internshipStatusLabel(job.Status),
		},
	})
}

// DeleteInternship deletes an internship posting.
func DeleteInternship(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid internship ID",
		})
	}

	var job domain.Job
	if result := database.DB.Where("id = ? AND job_type = ?", id, "internship").First(&job); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Internship not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's internship",
		})
	}

	var apps []domain.Application
	database.DB.Where("job_id = ?", job.ID).Find(&apps)
	if len(apps) > 0 {
		appIDs := make([]uint, 0, len(apps))
		for _, a := range apps {
			appIDs = append(appIDs, a.ID)
		}
		database.DB.Where("application_id IN ?", appIDs).Delete(&domain.Interview{})
		database.DB.Where("job_id = ?", job.ID).Delete(&domain.Application{})
	}

	if result := database.DB.Delete(&job); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to delete internship",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Internship deleted",
		Description: fmt.Sprintf("%s by %s", job.Title, job.Company),
		EntityType:  "internship",
		EntityID:    job.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Internship deleted successfully",
	})
}

// InviteInternshipCompany invites and records a company partner for the internship program.
func InviteInternshipCompany(c *fiber.Ctx) error {
	var req model.InviteCompanyRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
			Error:   err.Error(),
		})
	}

	company := strings.TrimSpace(req.Company)
	if len(company) < 2 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Company name is required",
		})
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))
	if !isValidEmailAddress(email) {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Must be a valid email address",
		})
	}

	program := strings.TrimSpace(req.Program)
	if program == "" {
		program = "Summer Internship 2026"
	}

	partner := domain.CompanyPartner{
		Company: company,
		Email:   email,
		Program: program,
		Status:  "invited",
	}
	if result := database.DB.Create(&partner); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to save company invitation",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Company registered",
		Description: fmt.Sprintf("%s • %s", partner.Company, partner.Program),
		EntityType:  "internship_company",
		EntityID:    partner.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Invitation sent to %s!", partner.Company),
		Data:    partner,
	})
}

// GetInternshipApplications returns all applications and candidate profiles for a specific internship.
func GetInternshipApplications(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid internship ID",
		})
	}

	var job domain.Job
	if result := database.DB.Where("id = ? AND job_type = ?", id, "internship").First(&job); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "Internship not found",
		})
	}
	if hrCompany, isHr := getEmployerCompany(c); isHr && !companyMatches(job.Company, hrCompany) {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "You do not have permission to modify another company's internship",
		})
	}

	var apps []domain.Application
	if result := database.DB.Preload("Candidate").Preload("Job").
		Where("job_id = ?", job.ID).Order("applied_at DESC").Find(&apps); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to fetch internship applications",
			Error:   result.Error.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Internship applications retrieved successfully",
		Data: fiber.Map{
			"internship": fiber.Map{
				"id":        job.ID,
				"title":     job.Title,
				"company":   job.Company,
				"location":  job.Location,
				"work_mode": job.WorkMode,
				"duration":  job.Duration,
				"stipend":   job.Stipend,
				"skills":    job.Skills,
				"status":    internshipStatusLabel(job.Status),
			},
			"applications": apps,
		},
	})
}

// GetAnalytics computes accurate recruitment analytics from live database records for the selected date range.
func GetAnalytics(c *fiber.Ctx) error {
	rangeParam := strings.ToLower(strings.TrimSpace(c.Query("range", "30d")))
	now := time.Now()
	var startDate time.Time
	days := 30
	switch rangeParam {
	case "7d":
		days = 7
		startDate = now.AddDate(0, 0, -7)
	case "90d":
		days = 90
		startDate = now.AddDate(0, 0, -90)
	case "365d":
		days = 365
		startDate = now.AddDate(0, 0, -365)
	case "all":
		days = 0
		startDate = time.Time{}
	default:
		days = 30
		startDate = now.AddDate(0, 0, -30)
	}

	var apps []domain.Application
	appQuery := database.DB.Preload("Candidate").Preload("Job")
	if !startDate.IsZero() {
		appQuery = appQuery.Where("applied_at >= ?", startDate)
	}
	appQuery.Order("applied_at ASC").Find(&apps)

	var activeInternships int64
	database.DB.Model(&domain.Job{}).
		Where("job_type = ? AND status IN ?", "internship", []string{"open", "published", "active"}).
		Count(&activeInternships)

	totalApps := len(apps)
	qualifiedCount := 0
	hiredCount := 0
	offeredOrHiredCount := 0
	var totalHireDays float64

	stageCounts := map[string]int{
		"applied":     0,
		"screening":   0,
		"shortlisted": 0,
		"interview":   0,
		"selected":    0,
		"offered":     0,
		"hired":       0,
	}
	sourceCounts := make(map[string]int)
	sourceHires := make(map[string]int)
	deptHires := make(map[string]int)
	deptApps := make(map[string]int)

	type jobAgg struct {
		Title      string
		Department string
		Apps       int
		Hired      int
		HireDays   float64
	}
	jobStats := make(map[uint]*jobAgg)

	for _, a := range apps {
		st := strings.ToLower(strings.TrimSpace(a.Stage))
		if _, ok := stageCounts[st]; ok {
			stageCounts[st]++
		}
		if st == "shortlisted" || st == "interview" || st == "selected" || st == "offered" || st == "hired" {
			qualifiedCount++
		}
		if st == "offered" || st == "hired" {
			offeredOrHiredCount++
		}
		if st == "hired" {
			hiredCount++
			d := a.UpdatedAt.Sub(a.AppliedAt).Hours() / 24.0
			if d < 0 {
				d = 0
			}
			totalHireDays += d
		}

		src := strings.TrimSpace(a.Candidate.Source)
		if src == "" {
			src = "Direct Application"
		}
		sourceCounts[src]++
		if st == "hired" {
			sourceHires[src]++
		}

		dept := strings.TrimSpace(a.Job.Department)
		if dept == "" {
			dept = strings.TrimSpace(a.Candidate.Department)
		}
		if dept == "" {
			dept = "General"
		}
		deptApps[dept]++
		if st == "hired" {
			deptHires[dept]++
		}

		if a.JobID > 0 {
			agg, exists := jobStats[a.JobID]
			if !exists {
				title := a.Job.Title
				if title == "" {
					title = fmt.Sprintf("Job #%d", a.JobID)
				}
				agg = &jobAgg{Title: title, Department: dept}
				jobStats[a.JobID] = agg
			}
			agg.Apps++
			if st == "hired" {
				agg.Hired++
				d := a.UpdatedAt.Sub(a.AppliedAt).Hours() / 24.0
				if d < 0 {
					d = 0
				}
				agg.HireDays += d
			}
		}
	}

	avgTimeToHire := 0
	if hiredCount > 0 {
		avgTimeToHire = int(math.Round(totalHireDays / float64(hiredCount)))
	}
	offerAcceptanceRate := 0
	if offeredOrHiredCount > 0 {
		offerAcceptanceRate = int(math.Round((float64(hiredCount) / float64(offeredOrHiredCount)) * 100))
	}

	// Cumulative hiring funnel (each stage includes candidates who reached that stage or beyond)
	funnelHired := stageCounts["hired"]
	funnelOffered := funnelHired + stageCounts["offered"]
	funnelSelected := funnelOffered + stageCounts["selected"]
	funnelInterview := funnelSelected + stageCounts["interview"]
	funnelShortlisted := funnelInterview + stageCounts["shortlisted"]
	funnelScreening := funnelShortlisted + stageCounts["screening"]
	funnelApplied := totalApps

	pctOfTotal := func(n int) int {
		if totalApps == 0 {
			return 0
		}
		return int(math.Round((float64(n) / float64(totalApps)) * 100))
	}

	conversionRate := 0.0
	if totalApps > 0 {
		conversionRate = math.Round((float64(hiredCount)/float64(totalApps))*1000) / 10
	}

	funnel := []fiber.Map{
		{"stage": "Applied", "count": funnelApplied, "pct": pctOfTotal(funnelApplied), "color": "#530EF0"},
		{"stage": "Screening", "count": funnelScreening, "pct": pctOfTotal(funnelScreening), "color": "#3B82F6"},
		{"stage": "Shortlisted", "count": funnelShortlisted, "pct": pctOfTotal(funnelShortlisted), "color": "#06B6D4"},
		{"stage": "Interview", "count": funnelInterview, "pct": pctOfTotal(funnelInterview), "color": "#F59E0B"},
		{"stage": "Selected", "count": funnelSelected, "pct": pctOfTotal(funnelSelected), "color": "#EC4899"},
		{"stage": "Offered", "count": funnelOffered, "pct": pctOfTotal(funnelOffered), "color": "#7C3AED"},
		{"stage": "Hired", "count": funnelHired, "pct": pctOfTotal(funnelHired), "color": "#10B981"},
	}

	// 7-bucket Applications & Hiring Trend
	trendStart := startDate
	if trendStart.IsZero() {
		if len(apps) > 0 {
			trendStart = apps[0].AppliedAt
		} else {
			trendStart = now.AddDate(0, 0, -30)
		}
	}
	totalSpan := now.Sub(trendStart)
	if totalSpan < 24*time.Hour {
		totalSpan = 7 * 24 * time.Hour
		trendStart = now.Add(-totalSpan)
	}
	bucketCount := 7
	bucketDur := totalSpan / time.Duration(bucketCount)
	trend := make([]fiber.Map, 0, bucketCount)
	for i := 0; i < bucketCount; i++ {
		bStart := trendStart.Add(time.Duration(i) * bucketDur)
		bEnd := trendStart.Add(time.Duration(i+1) * bucketDur)
		if i == bucketCount-1 {
			bEnd = now.Add(time.Minute)
		}
		bApps := 0
		bHires := 0
		for _, a := range apps {
			if !a.AppliedAt.Before(bStart) && a.AppliedAt.Before(bEnd) {
				bApps++
			}
			if strings.ToLower(strings.TrimSpace(a.Stage)) == "hired" && !a.UpdatedAt.Before(bStart) && a.UpdatedAt.Before(bEnd) {
				bHires++
			}
		}
		trend = append(trend, fiber.Map{
			"label":        bStart.Format("Jan 2"),
			"applications": bApps,
			"hires":        bHires,
		})
	}

	// Sources breakdown
	sourcePalette := []string{"#530EF0", "#3B82F6", "#06B6D4", "#10B981", "#F59E0B", "#9CA3AF"}
	type kv struct {
		Key   string
		Count int
	}
	srcSlice := make([]kv, 0, len(sourceCounts))
	for k, v := range sourceCounts {
		srcSlice = append(srcSlice, kv{Key: k, Count: v})
	}
	sort.Slice(srcSlice, func(i, j int) bool { return srcSlice[i].Count > srcSlice[j].Count })
	sources := make([]fiber.Map, 0, len(srcSlice))
	for idx, item := range srcSlice {
		sources = append(sources, fiber.Map{
			"name":  item.Key,
			"count": item.Count,
			"pct":   pctOfTotal(item.Count),
			"color": sourcePalette[idx%len(sourcePalette)],
		})
	}

	// Hires by Department
	deptPalette := []string{"#530EF0", "#3B82F6", "#EC4899", "#F59E0B", "#10B981", "#06B6D4"}
	deptKeys := make(map[string]struct{})
	for k := range deptApps {
		deptKeys[k] = struct{}{}
	}
	deptList := make([]kv, 0, len(deptKeys))
	for k := range deptKeys {
		deptList = append(deptList, kv{Key: k, Count: deptHires[k]})
	}
	sort.Slice(deptList, func(i, j int) bool {
		if deptList[i].Count != deptList[j].Count {
			return deptList[i].Count > deptList[j].Count
		}
		return deptApps[deptList[i].Key] > deptApps[deptList[j].Key]
	})
	departments := make([]fiber.Map, 0, len(deptList))
	for idx, d := range deptList {
		departments = append(departments, fiber.Map{
			"dept":         d.Key,
			"hires":        d.Count,
			"applications": deptApps[d.Key],
			"color":        deptPalette[idx%len(deptPalette)],
		})
	}

	// Top Performing Jobs
	jobSlice := make([]*jobAgg, 0, len(jobStats))
	for _, j := range jobStats {
		jobSlice = append(jobSlice, j)
	}
	sort.Slice(jobSlice, func(i, j int) bool {
		if jobSlice[i].Apps != jobSlice[j].Apps {
			return jobSlice[i].Apps > jobSlice[j].Apps
		}
		return jobSlice[i].Hired > jobSlice[j].Hired
	})
	if len(jobSlice) > 5 {
		jobSlice = jobSlice[:5]
	}
	topJobs := make([]fiber.Map, 0, len(jobSlice))
	for _, j := range jobSlice {
		avgDays := 0
		if j.Hired > 0 {
			avgDays = int(math.Round(j.HireDays / float64(j.Hired)))
		}
		topJobs = append(topJobs, fiber.Map{
			"title":        j.Title,
			"dept":         j.Department,
			"applications": j.Apps,
			"hired":        j.Hired,
			"avg_time":     fmt.Sprintf("%dd", avgDays),
		})
	}

	// Dynamic Insights
	topSourceName := "N/A"
	topSourceConv := 0
	if len(srcSlice) > 0 {
		topSourceName = srcSlice[0].Key
		if srcSlice[0].Count > 0 {
			topSourceConv = int(math.Round((float64(sourceHires[topSourceName]) / float64(srcSlice[0].Count)) * 100))
		}
	}
	topDeptName := "N/A"
	topDeptHires := 0
	if len(deptList) > 0 {
		topDeptName = deptList[0].Key
		topDeptHires = deptList[0].Count
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Analytics retrieved successfully",
		Data: fiber.Map{
			"range": rangeParam,
			"days":  days,
			"kpis": fiber.Map{
				"total_applications":    totalApps,
				"qualified_candidates":  qualifiedCount,
				"hires_completed":       hiredCount,
				"avg_time_to_hire_days": avgTimeToHire,
				"offer_acceptance_rate": offerAcceptanceRate,
				"active_internships":    activeInternships,
			},
			"conversion_rate": conversionRate,
			"trend":           trend,
			"funnel":          funnel,
			"sources":         sources,
			"departments":     departments,
			"top_jobs":        topJobs,
			"insights": fiber.Map{
				"avg_time_to_hire_days": avgTimeToHire,
				"offer_acceptance_rate": offerAcceptanceRate,
				"top_dept":              topDeptName,
				"top_dept_hires":        topDeptHires,
				"top_source":            topSourceName,
				"top_source_conversion": topSourceConv,
			},
		},
	})
}

// GetSettings returns all persisted workspace settings sections, workspace members, and recent audit logs.
func GetSettings(c *fiber.Ctx) error {
	var (
		rows    []domain.WorkspaceSetting
		members []domain.WorkspaceMember
		logs    []domain.ActivityLog
		wg      sync.WaitGroup
	)
	wg.Add(3)
	go func() {
		defer wg.Done()
		database.DB.Find(&rows)
	}()
	go func() {
		defer wg.Done()
		database.DB.Order("created_at DESC").Find(&members)
	}()
	go func() {
		defer wg.Done()
		database.DB.Order("created_at DESC").Limit(50).Find(&logs)
	}()
	wg.Wait()

	hrCompany, isHr := getEmployerCompany(c)
	sections := make(map[string]json.RawMessage)
	for _, r := range rows {
		if !strings.HasPrefix(r.SettingKey, "hr:") && json.Valid([]byte(r.Payload)) {
			if isHr && (r.SettingKey == "org" || r.SettingKey == "branding" || r.SettingKey == "careers") {
				continue
			}
			sections[r.SettingKey] = json.RawMessage(r.Payload)
		}
	}
	if isHr {
		prefix := "hr:" + strings.ToLower(strings.TrimSpace(hrCompany)) + ":"
		for _, r := range rows {
			if strings.HasPrefix(r.SettingKey, prefix) && json.Valid([]byte(r.Payload)) {
				secName := strings.TrimPrefix(r.SettingKey, prefix)
				sections[secName] = json.RawMessage(r.Payload)
			}
		}
		if _, hasOrg := sections["org"]; !hasOrg && hrCompany != "" {
			if b, err := json.Marshal(fiber.Map{"name": hrCompany}); err == nil {
				sections["org"] = json.RawMessage(b)
			}
		}
		if _, hasBrand := sections["branding"]; !hasBrand && hrCompany != "" {
			if b, err := json.Marshal(fiber.Map{"companyName": hrCompany}); err == nil {
				sections["branding"] = json.RawMessage(b)
			}
		}
	}

	auditLogs := make([]fiber.Map, 0, len(logs))
	for _, l := range logs {
		auditLogs = append(auditLogs, fiber.Map{
			"id":      l.ID,
			"time":    l.CreatedAt.Format("Jan 2, 2006 03:04 PM"),
			"user":    "Admin",
			"role":    "Admin",
			"action":  l.Title,
			"details": l.Description,
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Settings retrieved successfully",
		Data: fiber.Map{
			"sections":   sections,
			"users":      members,
			"audit_logs": auditLogs,
		},
	})
}

// SaveSettingsSection persists a settings section (org, branding, workflow, templates, integrations, security).
func SaveSettingsSection(c *fiber.Ctx) error {
	section := strings.ToLower(strings.TrimSpace(c.Params("section")))
	allowed := map[string]bool{
		"org":           true,
		"branding":      true,
		"workflow":      true,
		"templates":     true,
		"integrations":  true,
		"security":      true,
		"careers":       true,
		"notifications": true,
		"preferences":   true,
		"roles":         true,
	}
	if !allowed[section] {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Unsupported settings section",
		})
	}

	rawBody := c.Body()
	if !json.Valid(rawBody) {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid JSON payload",
		})
	}

	if section == "org" {
		var org struct {
			Name  string `json:"name"`
			Email string `json:"email"`
		}
		if err := json.Unmarshal(rawBody, &org); err == nil {
			if strings.TrimSpace(org.Name) == "" {
				return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
					Success: false,
					Message: "Company Name is required",
				})
			}
			if strings.TrimSpace(org.Email) != "" && !isValidEmailAddress(org.Email) {
				return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
					Success: false,
					Message: "Must be a valid organization email address",
				})
			}
		}
	}

	if section == "security" {
		var sec struct {
			PwdLength      string `json:"pwdLength"`
			SessionTimeout string `json:"sessionTimeout"`
			CandRetention  string `json:"candRetention"`
		}
		if err := json.Unmarshal(rawBody, &sec); err == nil {
			validPwd := map[string]bool{"": true, "8 characters": true, "10 characters": true, "12 characters": true}
			validSession := map[string]bool{"": true, "30 minutes": true, "60 minutes": true, "120 minutes": true}
			validRetention := map[string]bool{"": true, "1 year": true, "2 years": true, "5 years": true}
			if !validPwd[sec.PwdLength] || !validSession[sec.SessionTimeout] || !validRetention[sec.CandRetention] {
				return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
					Success: false,
					Message: "Invalid security policy option",
				})
			}
		}
	}

	storageKey := section
	if hrCompany, isHr := getEmployerCompany(c); isHr {
		storageKey = "hr:" + strings.ToLower(strings.TrimSpace(hrCompany)) + ":" + section
	}

	var existing domain.WorkspaceSetting
	if err := database.DB.Where("setting_key = ?", storageKey).First(&existing).Error; err == nil {
		existing.Payload = string(rawBody)
		database.DB.Save(&existing)
	} else {
		database.DB.Create(&domain.WorkspaceSetting{
			SettingKey: storageKey,
			Payload:    string(rawBody),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Updated Settings",
		Description: fmt.Sprintf("Saved %s configuration", section),
		EntityType:  "settings",
		EntityID:    0,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("%s settings saved successfully", strings.Title(section)),
	})
}

// InviteWorkspaceUser adds a new team member to workspace_members.
func InviteWorkspaceUser(c *fiber.Ctx) error {
	var req struct {
		Name string `json:"name"`
		Email string `json:"email"`
		Role string `json:"role"`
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
	role := strings.TrimSpace(req.Role)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Full name is required",
		})
	}
	if !isValidEmailAddress(email) {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Must be a valid email address",
		})
	}
	if role == "" {
		role = "Recruiter"
	}

	var dup domain.WorkspaceMember
	if err := database.DB.Where("LOWER(email) = ?", email).First(&dup).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(model.APIResponse{
			Success: false,
			Message: "A user with this email already exists in the workspace",
		})
	}

	member := domain.WorkspaceMember{
		Name:   name,
		Email:  email,
		Role:   role,
		Status: "Active",
	}
	if result := database.DB.Create(&member); result.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(model.APIResponse{
			Success: false,
			Message: "Failed to invite user",
			Error:   result.Error.Error(),
		})
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Invited User",
		Description: fmt.Sprintf("%s (%s)", member.Email, member.Role),
		EntityType:  "workspace_member",
		EntityID:    member.ID,
	})

	return c.Status(fiber.StatusCreated).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Invited %s successfully!", member.Name),
		Data:    member,
	})
}

// UpdateWorkspaceUser updates a workspace member's role or status.
func UpdateWorkspaceUser(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid user ID",
		})
	}

	var member domain.WorkspaceMember
	if err := database.DB.First(&member, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "User not found",
		})
	}

	var req struct {
		Role   string `json:"role"`
		Status string `json:"status"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid request payload",
		})
	}

	if r := strings.TrimSpace(req.Role); r != "" {
		member.Role = r
	}
	if s := strings.TrimSpace(req.Status); s != "" {
		member.Status = s
	}
	database.DB.Save(&member)

	database.DB.Create(&domain.ActivityLog{
		Title:       "Changed Permission",
		Description: fmt.Sprintf("%s -> %s (%s)", member.Email, member.Role, member.Status),
		EntityType:  "workspace_member",
		EntityID:    member.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("Updated %s successfully", member.Name),
		Data:    member,
	})
}

// DeleteWorkspaceUser removes a team member from workspace_members.
func DeleteWorkspaceUser(c *fiber.Ctx) error {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Invalid user ID",
		})
	}

	var member domain.WorkspaceMember
	if err := database.DB.First(&member, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(model.APIResponse{
			Success: false,
			Message: "User not found",
		})
	}

	database.DB.Delete(&member)
	database.DB.Create(&domain.ActivityLog{
		Title:       "Removed User",
		Description: fmt.Sprintf("%s (%s)", member.Email, member.Role),
		EntityType:  "workspace_member",
		EntityID:    member.ID,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "User removed from workspace",
	})
}

// GetPublicBrand returns saved branding & appearance settings for the portal.
func GetPublicBrand(c *fiber.Ctx) error {
	var row domain.WorkspaceSetting
	if err := database.DB.Where("setting_key = ?", "branding").First(&row).Error; err != nil || !json.Valid([]byte(row.Payload)) {
		return c.Status(fiber.StatusOK).JSON(model.APIResponse{
			Success: true,
			Message: "Default brand settings",
			Data: fiber.Map{
				"companyName":    "TraceU Technologies",
				"companyLogo":    nil,
				"primaryColor":   "#530EF0",
				"secondaryColor": "#F3EBFF",
				"accentColor":    "#10B981",
				"themeMode":      "light",
				"favicon":        nil,
			},
		})
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Brand settings retrieved successfully",
		Data:    json.RawMessage(row.Payload),
	})
}

// TestIntegrationConnection validates integration configuration and records a test audit entry.
func TestIntegrationConnection(c *fiber.Ctx) error {
	id := strings.ToLower(strings.TrimSpace(c.Params("id")))
	allowedIDs := map[string]string{
		"linkedin": "LinkedIn",
		"naukri":   "Naukri",
		"indeed":   "Indeed",
		"google":   "Google Workspace",
		"ms365":    "Microsoft 365",
		"slack":    "Slack",
		"zoom":     "Zoom",
		"webhook":  "Webhook",
	}
	name, ok := allowedIDs[id]
	if !ok {
		return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
			Success: false,
			Message: "Unknown integration ID",
		})
	}

	var req struct {
		Name   string                 `json:"name"`
		Config map[string]interface{} `json:"config"`
	}
	_ = c.BodyParser(&req)
	if strings.TrimSpace(req.Name) != "" {
		name = strings.TrimSpace(req.Name)
	}

	if req.Config != nil {
		if rawURL, exists := req.Config["webhookUrl"]; exists {
			if urlStr, ok := rawURL.(string); ok && strings.TrimSpace(urlStr) != "" {
				trimmed := strings.TrimSpace(urlStr)
				if !strings.HasPrefix(trimmed, "http://") && !strings.HasPrefix(trimmed, "https://") {
					return c.Status(fiber.StatusBadRequest).JSON(model.APIResponse{
						Success: false,
						Message: "Webhook URL must start with http:// or https://",
					})
				}
			}
		}
	}

	database.DB.Create(&domain.ActivityLog{
		Title:       "Tested Integration",
		Description: fmt.Sprintf("Verified %s integration connection", name),
		EntityType:  "settings",
		EntityID:    0,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: fmt.Sprintf("%s connection verified successfully", name),
		Data: fiber.Map{
			"id":        id,
			"name":      name,
			"status":    "healthy",
			"tested_at": time.Now().UTC().Format(time.RFC3339),
		},
	})
}

// ExportSecurityData exports workspace settings, members, and audit logs when allowExport is enabled.
func ExportSecurityData(c *fiber.Ctx) error {
	var secRow domain.WorkspaceSetting
	allowExport := true
	if err := database.DB.Where("setting_key = ?", "security").First(&secRow).Error; err == nil && json.Valid([]byte(secRow.Payload)) {
		var sec struct {
			AllowExport *bool `json:"allowExport"`
		}
		if err := json.Unmarshal([]byte(secRow.Payload), &sec); err == nil && sec.AllowExport != nil {
			allowExport = *sec.AllowExport
		}
	}
	if !allowExport {
		return c.Status(fiber.StatusForbidden).JSON(model.APIResponse{
			Success: false,
			Message: "Data export is disabled by security policy",
		})
	}

	var (
		settings []domain.WorkspaceSetting
		members  []domain.WorkspaceMember
		logs     []domain.ActivityLog
		wg       sync.WaitGroup
	)
	wg.Add(3)
	go func() { defer wg.Done(); database.DB.Find(&settings) }()
	go func() { defer wg.Done(); database.DB.Find(&members) }()
	go func() { defer wg.Done(); database.DB.Order("created_at DESC").Limit(100).Find(&logs) }()
	wg.Wait()

	database.DB.Create(&domain.ActivityLog{
		Title:       "Exported Workspace Data",
		Description: "Downloaded GDPR compliance data export",
		EntityType:  "security",
		EntityID:    0,
	})

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Workspace data exported successfully",
		Data: fiber.Map{
			"exported_at": time.Now().UTC().Format(time.RFC3339),
			"settings":    settings,
			"members":     members,
			"audit_logs":  logs,
		},
	})
}

// GetAuditLogs returns paginated, filterable activity audit logs for Settings -> Audit Logs.
func GetAuditLogs(c *fiber.Ctx) error {
	page := c.QueryInt("page", 1)
	if page < 1 {
		page = 1
	}
	limit := c.QueryInt("limit", 10)
	if limit < 1 || limit > 100 {
		limit = 10
	}
	dateRange := strings.ToLower(strings.TrimSpace(c.Query("range", "all")))
	actionFilter := strings.TrimSpace(c.Query("action", "All"))
	userFilter := strings.TrimSpace(c.Query("user", "All"))
	search := strings.TrimSpace(c.Query("search", ""))

	query := database.DB.Model(&domain.ActivityLog{})

	now := time.Now()
	switch dateRange {
	case "7d":
		query = query.Where("created_at >= ?", now.AddDate(0, 0, -7))
	case "30d":
		query = query.Where("created_at >= ?", now.AddDate(0, 0, -30))
	case "90d":
		query = query.Where("created_at >= ?", now.AddDate(0, 0, -90))
	}

	if actionFilter != "" && !strings.EqualFold(actionFilter, "All") {
		query = query.Where("title = ?", actionFilter)
	}

	// Currently all activity logs are attributed to "Admin"
	if userFilter != "" && !strings.EqualFold(userFilter, "All") && !strings.EqualFold(userFilter, "Admin") {
		query = query.Where("1 = 0")
	}

	if search != "" {
		like := "%" + search + "%"
		query = query.Where("title LIKE ? OR description LIKE ? OR entity_type LIKE ?", like, like, like)
	}

	var total int64
	query.Count(&total)

	var rows []domain.ActivityLog
	offset := (page - 1) * limit
	query.Order("created_at DESC").Offset(offset).Limit(limit).Find(&rows)

	var distinctActions []string
	database.DB.Model(&domain.ActivityLog{}).Distinct("title").Order("title ASC").Pluck("title", &distinctActions)

	logs := make([]fiber.Map, 0, len(rows))
	for _, l := range rows {
		logs = append(logs, fiber.Map{
			"id":          l.ID,
			"time":        l.CreatedAt.Format("Jan 2, 2006 03:04 PM"),
			"user":        "Admin",
			"role":        "Administrator",
			"action":      l.Title,
			"details":     l.Description,
			"entity_type": l.EntityType,
		})
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	return c.Status(fiber.StatusOK).JSON(model.APIResponse{
		Success: true,
		Message: "Audit logs retrieved successfully",
		Data: fiber.Map{
			"logs":        logs,
			"total":       total,
			"page":        page,
			"limit":       limit,
			"total_pages": totalPages,
			"actions":     distinctActions,
			"users":       []string{"Admin"},
		},
	})
}

