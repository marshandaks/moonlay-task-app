package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"taskapp/db"

	"github.com/gin-gonic/gin"
)

// Request dari frontend
type ChatRequest struct {
	Message string `json:"message"`
}

// Response ke frontend
type ChatResponse struct {
	Answer string `json:"answer"`
}

// Struktur task minimal untuk dipakai chatbot
type TaskLite struct {
	ID           string     `json:"id"`
	Title        string     `json:"title"`
	Description  string     `json:"description"`
	Status       string     `json:"status"`
	Deadline     *time.Time `json:"deadline"` // ✅ tambahkan biar bisa handle pertanyaan deadline
	AssigneeID   string     `json:"assignee_id"`
	AssigneeName string     `json:"assignee_name"`
}

// =============
// MAIN HANDLER
// =============
func Chat(c *gin.Context) {
	var req ChatRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Message) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "message is required"})
		return
	}

	// ambil user_id dari middleware (kalau ada)
	userIDAny, _ := c.Get("user_id")
	userID, _ := userIDAny.(string)

	// ambil role dari middleware (kalau ada)
	roleAny, _ := c.Get("role")
	role, _ := roleAny.(string)

	// ambil data tasks
	tasks, err := getTasksForChat(role, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "failed to load tasks: " + err.Error(),
		})
		return
	}

	// kalau gak ada OPENAI_API_KEY -> fallback manual
	openAIKey := os.Getenv("OPENAI_API_KEY")
	if openAIKey == "" {
		answer := fallbackAnswer(req.Message, tasks)
		c.JSON(http.StatusOK, ChatResponse{Answer: answer})
		return
	}

	// pakai OpenAI
	answer, err := answerWithOpenAI(openAIKey, req.Message, tasks)
	if err != nil {
		answerFallback := fallbackAnswer(req.Message, tasks)
		c.JSON(http.StatusOK, ChatResponse{
			Answer: "fallback mode aktif.\n\n" + answerFallback,
		})
		return
	}

	c.JSON(http.StatusOK, ChatResponse{Answer: answer})
}

// =======================
// QUERY DATABASE
// =======================
func getTasksForChat(role string, userID string) ([]TaskLite, error) {
	ctx := context.Background()

	rows, err := db.Pool.Query(ctx, `
		SELECT 
			t.id,
			t.title,
			COALESCE(t.description,'') as description,
			COALESCE(t.status,'todo') as status,
			t.deadline,
			COALESCE(t.assignee_id,'') as assignee_id
		FROM tasks t
		ORDER BY t.id DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []TaskLite
	for rows.Next() {
		var t TaskLite
		err := rows.Scan(&t.ID, &t.Title, &t.Description, &t.Status, &t.Deadline, &t.AssigneeID)
		if err != nil {
			return nil, err
		}
		if t.Status == "" {
			t.Status = "todo"
		}
		t.AssigneeName = "-"
		result = append(result, t)
	}

	return result, nil
}

// =======================
// FALLBACK MODE
// =======================
func fallbackAnswer(message string, tasks []TaskLite) string {
	q := strings.ToLower(message)

	// jumlah selesai
	if strings.Contains(q, "jumlah") && strings.Contains(q, "selesai") {
		cnt := 0
		for _, t := range tasks {
			if strings.Contains(strings.ToLower(t.Status), "done") || strings.Contains(strings.ToLower(t.Status), "selesai") {
				cnt++
			}
		}
		return fmt.Sprintf("Jumlah task yang sudah selesai: **%d** ✅", cnt)
	}

	// belum selesai
	if strings.Contains(q, "belum") && strings.Contains(q, "selesai") {
		var titles []string
		for _, t := range tasks {
			if !strings.Contains(strings.ToLower(t.Status), "done") {
				titles = append(titles, "- "+t.Title)
			}
		}
		if len(titles) == 0 {
			return "Semua task sudah selesai 🎉"
		}
		return "Task yang belum selesai:\n" + strings.Join(titles, "\n")
	}

	// deadline hari ini
	if strings.Contains(q, "hari ini") && strings.Contains(q, "deadline") {
		today := time.Now().Format("2006-01-02")
		var titles []string
		for _, t := range tasks {
			if t.Deadline == nil {
				continue
			}
			if t.Deadline.Format("2006-01-02") == today {
				titles = append(titles, "- "+t.Title)
			}
		}
		if len(titles) == 0 {
			return "Tidak ada task yang deadline-nya hari ini 📅"
		}
		return "Task yang deadline-nya hari ini:\n" + strings.Join(titles, "\n")
	}

	// assignee
	if strings.Contains(q, "siapa") && strings.Contains(q, "assignee") {
		idx := strings.Index(q, "task")
		if idx != -1 {
			guess := strings.TrimSpace(message[idx+4:])
			guess = strings.Trim(guess, "[]\"' ")
			for _, t := range tasks {
				if strings.EqualFold(t.Title, guess) {
					return fmt.Sprintf("Assignee dari task **%s** adalah: **%s**", t.Title, t.AssigneeName)
				}
			}
			return "Aku gak nemu task dengan judul: " + guess
		}
		return "Gunakan format: *Siapa assignee dari task [judul task]*"
	}

	return "Aku bisa bantu soal task kamu 🧠\nContoh:\n- Tampilkan semua task yang statusnya belum selesai\n- Berapa jumlah task yang sudah selesai?\n- Task apa saja yang deadlinenya hari ini?\n- Siapa assignee dari task [judul task]"
}

// =======================
// OPENAI IMPLEMENTATION
// =======================
type openAIReq struct {
	Model    string      `json:"model"`
	Messages []openAIMsg `json:"messages"`
	Temp     float64     `json:"temperature,omitempty"`
}

type openAIMsg struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type openAIResp struct {
	Choices []struct {
		Message openAIMsg `json:"message"`
	} `json:"choices"`
}

func answerWithOpenAI(apiKey string, userMessage string, tasks []TaskLite) (string, error) {
	max := 30
	if len(tasks) < max {
		max = len(tasks)
	}
	var sb strings.Builder
	for i := 0; i < max; i++ {
		t := tasks[i]
		deadline := "-"
		if t.Deadline != nil {
			deadline = t.Deadline.Format("2006-01-02")
		}
		sb.WriteString(fmt.Sprintf("[%d] %s | %s | deadline=%s | assignee=%s\n",
			i+1, t.Title, t.Status, deadline, t.AssigneeName))
	}

	system := `
Kamu adalah AI Chatbot untuk sistem manajemen tugas.
Jawaban harus berdasarkan data task berikut dan ditulis dengan bahasa Indonesia yang ringkas dan jelas.
Tugasmu menjawab:
- task belum selesai
- jumlah task selesai
- deadline hari ini
- siapa assignee dari task [judul task]
Kalau task tidak ditemukan, katakan tidak ditemukan.
`

	payload := openAIReq{
		Model: "gpt-4o-mini",
		Messages: []openAIMsg{
			{Role: "system", Content: system},
			{Role: "user", Content: "Data task:\n" + sb.String()},
			{Role: "user", Content: "Pertanyaan:\n" + userMessage},
		},
		Temp: 0.2,
	}

	body, _ := json.Marshal(payload)

	req, err := http.NewRequest("POST", "https://api.openai.com/v1/chat/completions", bytes.NewBuffer(body))
	if err != nil {
		return "", err
	}

	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 25 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("OpenAI status code %d", resp.StatusCode)
	}

	var out openAIResp
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return "", err
	}

	if len(out.Choices) == 0 {
		return "", fmt.Errorf("empty response")
	}

	return strings.TrimSpace(out.Choices[0].Message.Content), nil
}
