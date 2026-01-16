package handlers

import (
	"context"
	"net/http"

	"taskapp/db"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type CreateUserInput struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Role     string `json:"role"`
}

func CreateUser(c *gin.Context) {
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "admin only"})
		return
	}

	var input CreateUserInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid input"})
		return
	}

	hashed, _ := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)

	_, err := db.Pool.Exec(context.Background(),
		"INSERT INTO users (id, name, email, password, role) VALUES ($1,$2,$3,$4,$5)",
		uuid.New(), input.Name, input.Email, string(hashed), input.Role,
	)

	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed create user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "user created"})
}

func GetUsers(c *gin.Context) {
	rows, err := db.Pool.Query(context.Background(), "SELECT id, name, email, role FROM users")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "db error"})
		return
	}
	defer rows.Close()

	users := []gin.H{}
	for rows.Next() {
		var id, name, email, role string
		rows.Scan(&id, &name, &email, &role)
		users = append(users, gin.H{"id": id, "name": name, "email": email, "role": role})
	}

	c.JSON(http.StatusOK, users)
}
func DeleteUser(c *gin.Context) {
	id := c.Param("id")

	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "admin only"})
		return
	}

	// Cek apakah user-nya ada dulu
	var exists bool
	err := db.Pool.QueryRow(context.Background(),
		"SELECT EXISTS(SELECT 1 FROM users WHERE id=$1)", id).Scan(&exists)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "db error"})
		return
	}

	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	// Hapus user
	_, err = db.Pool.Exec(context.Background(), "DELETE FROM users WHERE id=$1", id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "user deleted",
		"id":      id,
	})
}
