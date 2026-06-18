import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Gemini API Proxy
  app.post("/api/gemini", async (req, res) => {
    const { prompt, model, config } = req.body;
    console.log(`[Gemini Proxy] Request: model=${model}, hasPrompt=${!!prompt}`);
    
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        console.error("[Gemini Proxy] CRITICAL: GEMINI_API_KEY is missing");
        return res.status(500).json({ error: "Ключ API (GEMINI_API_KEY) не настроен. Пожалуйста, добавьте его в настройках (Settings > Secrets)." });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const client = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' }
        }
      });

      // Map models to supported ones
      let selectedModel = model || "gemini-3-flash-preview";
      if (selectedModel === "gemini-2.0-flash") selectedModel = "gemini-3-flash-preview";
      
      console.log(`[Gemini Proxy] Using model: ${selectedModel}`);

      const response = await client.models.generateContent({
        model: selectedModel,
        contents: prompt,
        config,
      });

      // Handle image generation response if model is an image generation model
      if (selectedModel.includes("image")) {
        const parts = response.candidates?.[0]?.content?.parts;
        if (parts) {
          for (const part of parts) {
            if (part.inlineData) {
              console.log("[Gemini Proxy] Image generated successfully");
              return res.json({ image: `data:image/png;base64,${part.inlineData.data}` });
            }
          }
        }
        console.warn("[Gemini Proxy] No image in response parts");
        throw new Error("Изображение не было сгенерировано. Попробуйте изменить описание квеста.");
      }

      // Default text response
      if (response.text) {
        console.log("[Gemini Proxy] Text generated successfully");
        return res.json({ text: response.text });
      }
      
      console.error("[Gemini Proxy] Response had no text and was not an image");
      throw new Error("Система не вернула результат. Попробуйте перефразировать запрос.");
    } catch (error: any) {
      console.error("[Gemini Proxy] Error details:", error);
      
      let message = error.message || "Ошибка системы при обработке запроса";
      if (message.includes("403") || message.includes("PERMISSION_DENIED")) {
        message = "Доступ запрещен. Проверьте правильность API ключа в настройках.";
      } else if (message.includes("400") || message.includes("API_KEY_INVALID")) {
        message = "Некорректный API ключ. Пожалуйста, обновите его в настройках.";
      } else if (message.includes("429") || message.includes("QUOTA_EXCEEDED")) {
        message = "Лимит запросов исчерпан. Попробуйте позже или используйте платный ключ.";
      }
      
      res.status(500).json({ error: message });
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
