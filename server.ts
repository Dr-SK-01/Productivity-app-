import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI-Powered Task Planner Endpoint using Gemini
  app.post("/api/plan-task", async (req, res) => {
    try {
      const { title, description, priority, dueDate } = req.body;
      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        console.warn("GEMINI_API_KEY is not configured. Falling back to rule-based planner.");
        // Friendly local fallback
        return res.json({
          subtasks: [
            "Prepare working environment and set up necessary tools",
            "Execute the core components of the task methodically",
            "Review the quality of completed work and make finishing touches",
            "Take a short break to celebrate your progress!"
          ],
          strategy: "Focus deeply on the most critical elements first, breaking them down into manageable focus chunks.",
          suggestedDuration: "45 minutes",
          motivationalTip: "Every single step forward is a step towards success! Start small, build momentum, and keep going. You've totally got this! ✨"
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Suggest a highly efficient step-by-step breakdown (subtasks) and execution strategy for this task:
Title: ${title}
Description: ${description || 'No description provided'}
Priority: ${priority || 'medium'}
Due Date: ${dueDate || 'Not specified'}

Return a JSON object matching this structure:
{
  "subtasks": ["subtask 1", "subtask 2", ...], // 3-6 distinct concrete subtasks to complete this task
  "strategy": "Brief, high-efficiency plan of attack to complete the task efficiently.",
  "suggestedDuration": "e.g., '30 minutes' or '1.5 hours'",
  "motivationalTip": "A highly motivational, warm, and friendly message encouraging the user. Mention how satisfying completing this will feel!"
}`,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const text = response.text || "{}";
      const plan = JSON.parse(text);
      return res.json(plan);
    } catch (error: any) {
      console.error("Error generating task plan with Gemini:", error);
      res.status(500).json({ error: "Failed to generate task plan: " + error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
