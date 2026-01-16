package handlers

import (
	"context"
	"net/http"

	"taskapp/db"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// ===== STRUCT INPUT =====
type TaskInput struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	Status      string `json:"status"`
}

// ===== CREATE TASK =====
func CreateTask(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var input TaskInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid input"})
		return
	}

	_, err := db.Pool.Exec(context.Background(),
		`INSERT INTO tasks (id, title, description, status, user_id)
		 VALUES ($1, $2, $3, $4, $5)`,
		uuid.New(), input.Title, input.Description, input.Status, userID,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create task"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "task created"})
}

// ===== GET ALL TASKS =====
func GetTasks(c *gin.Context) {
	userID := c.GetString("user_id")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	rows, err := db.Pool.Query(context.Background(),
		`SELECT id, title, description, status 
		 FROM tasks 
		 WHERE user_id = $1
		 ORDER BY created_at DESC`,
		userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "database error"})
		return
	}
	defer rows.Close()

	var tasks []gin.H
	for rows.Next() {
		var id, title, desc, status string
		if err := rows.Scan(&id, &title, &desc, &status); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "scan error"})
			return
		}

		tasks = append(tasks, gin.H{
			"id":          id,
			"title":       title,
			"description": desc,
			"status":      status,
		})
	}

	c.JSON(http.StatusOK, tasks)
}

// ===== GET TASK BY ID =====
func GetTaskByID(c *gin.Context) {
	taskID := c.Param("id")
	userID := c.GetString("user_id")

	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var task struct {
		ID          string `json:"id"`
		Title       string `json:"title"`
		Description string `json:"description"`
		Status      string `json:"status"`
	}

	err := db.Pool.QueryRow(context.Background(),
		`SELECT id, title, description, status
		 FROM tasks
		 WHERE id = $1 AND user_id = $2`,
		taskID, userID,
	).Scan(&task.ID, &task.Title, &task.Description, &task.Status)

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found or unauthorized"})
		return
	}

	c.JSON(http.StatusOK, task)
}

// ===== UPDATE TASK =====
func UpdateTask(c *gin.Context) {
	taskID := c.Param("id")
	userID := c.GetString("user_id")

	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var input TaskInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid input"})
		return
	}

	result, err := db.Pool.Exec(context.Background(),
		`UPDATE tasks
		 SET title = $1, description = $2, status = $3
		 WHERE id = $4 AND user_id = $5`,
		input.Title, input.Description, input.Status, taskID, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update task"})
		return
	}

	// ✅ FIX: pgx RowsAffected() cuma return 1 value
	rows := result.RowsAffected()
	if rows == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found or unauthorized"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "task updated"})
}

// ===== DELETE TASK =====
func DeleteTask(c *gin.Context) {
	taskID := c.Param("id")
	userID := c.GetString("user_id")

	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	result, err := db.Pool.Exec(context.Background(),
		`DELETE FROM tasks
		 WHERE id = $1 AND user_id = $2`,
		taskID, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete task"})
		return
	}

	// ✅ FIX: pgx RowsAffected() cuma return 1 value
	rows := result.RowsAffected()
	if rows == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found or unauthorized"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "task deleted"})
}
