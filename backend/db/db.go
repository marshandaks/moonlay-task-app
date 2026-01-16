package db

import (
	"context"
	"log"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

var Pool *pgxpool.Pool

func Connect() {
	dsn := "postgres://taskapp:taskapp@localhost:5432/taskapp?sslmode=disable"

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		log.Fatal("DB connection error:", err)
	}

	if err := pool.Ping(ctx); err != nil {
		log.Fatal("DB ping error:", err)
	}

	Pool = pool
	log.Println("✅ Connected to PostgreSQL")
}
