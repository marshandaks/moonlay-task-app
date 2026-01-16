package main

import (
	"time"
	"taskapp/db"
	"taskapp/handlers"
	"taskapp/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	// Init database
	db.Connect()
	db.Migrate()
	db.SeedAdmin()

	r := gin.Default()

	// ✅ CORS middleware (BIAR FRONTEND BISA CALL API)
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:3000"}, // frontend Next.js
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Public routes
	r.POST("/auth/login", handlers.Login)
	r.POST("/auth/register", handlers.Register)

	// Protected routes
	protected := r.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		// USER ROUTES
		protected.POST("/users", handlers.CreateUser)
		protected.GET("/users", handlers.GetUsers)
		protected.DELETE("/users/:id", handlers.DeleteUser)

		// TASK ROUTES
		protected.POST("/tasks", handlers.CreateTask)
		protected.GET("/tasks", handlers.GetTasks)
		protected.GET("/tasks/:id", handlers.GetTaskByID)
		protected.PUT("/tasks/:id", handlers.UpdateTask)
		protected.DELETE("/tasks/:id", handlers.DeleteTask)

		protected.POST("/chat", handlers.Chat)

	}

	r.Run(":8000")
}
