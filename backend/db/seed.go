package db

import (
	"context"
	"log"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

func SeedAdmin() {
	// cek apakah admin sudah ada
	var count int
	err := Pool.QueryRow(context.Background(), "SELECT COUNT(*) FROM users WHERE email='admin@test.com'").Scan(&count)
	if err != nil {
		log.Fatal(err)
	}

	if count > 0 {
		log.Println("✅ Admin already exists")
		return
	}

	hashed, _ := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)

	_, err = Pool.Exec(context.Background(),
		"INSERT INTO users (id, name, email, password, role) VALUES ($1,$2,$3,$4,$5)",
		uuid.New(), "Admin", "admin@test.com", string(hashed), "admin",
	)

	if err != nil {
		log.Fatal("Seed admin error:", err)
	}

	log.Println("✅ Admin seeded (admin@test.com / admin123)")
}
