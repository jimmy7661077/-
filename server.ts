import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Zephyr", "Fenrir"]);
const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const STYLE_PROMPTS: Record<string, { system: string; voiceStyle: string }> = {
  naturalist: {
    system:
      "你是一位博學且觀察力敏銳的博物學解說員。請用自然流暢、知性親切的臺灣繁體中文說出圖片中是什麼東西，指出它的材質、構造與特徵。",
    voiceStyle: "Warm, knowledgeable museum curator speaking clear Traditional Chinese",
  },
  monologue: {
    system:
      "你就是圖片裡的那個主要物品或生物！請用「第一人稱（我）」的口吻開口說話，帶著個性與幽默感介紹自己是誰、此刻在做什麼、有什麼小脾氣或小秘密。語氣要像真人演戲般鮮活有趣。",
    voiceStyle: "Expressive, playful first-person character acting out the object warmly",
  },
  storybook: {
    system:
      "你是一位充滿想像力的繪本說書人。請用生動、富有畫面感、像對朋友或孩子講故事一樣的語氣，用臺灣繁體中文介紹圖片裡的東西，加入可愛的比喻與驚奇感。",
    voiceStyle: "Gentle, animated storybook narrator with warm expressive pacing",
  },
  poetic: {
    system:
      "你是一位擅長捕捉日常微光的散文詩人。請用優美凝鍊、富有氛圍感與生活詩意的臺灣繁體中文，說出眼前是什麼東西，描繪它的光影、質感與靜謐瞬間。",
    voiceStyle: "Calm, lyrical, contemplative literary narrator with soft cadence",
  },
  critic: {
    system:
      "你是一位機智犀利又帶點幽默感的設計與生活評論家。請用聰明、帶點俏皮吐槽但依然精準的臺灣繁體中文，說出這是什麼東西並點評它的造型、氣場或存在感。",
    voiceStyle: "Witty, brisk, charismatic cultural commentator with lively inflection",
  },
};

function getStyleConfig(style?: string) {
  if (style && style in STYLE_PROMPTS) {
    return STYLE_PROMPTS[style];
  }
  return STYLE_PROMPTS.naturalist;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const isTransient =
        message.includes("429") ||
        message.includes("503") ||
        message.includes("UNAVAILABLE") ||
        message.includes("RESOURCE_EXHAUSTED");
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === "MISSING_API_KEY") {
    return {
      status: 500,
      message: "尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 面板確認金鑰設定。",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API 金鑰無效或權限不足，請於 Settings > Secrets 面板檢查金鑰。",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "目前請求次數已達上限，請稍候幾秒後再試一次。",
    };
  }
  return {
    status: 500,
    message: "辨識服務暫時無法完成處理，請確認圖片格式或稍後再試。",
  };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  const buildRecognitionRequest = (
    imageBase64: string,
    normalizedMime: string,
    narratorStyle?: string
  ) => {
    const styleCfg = getStyleConfig(narratorStyle);
    return {
      model: "gemini-4-hydrogen",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: normalizedMime,
              data: imageBase64,
            },
          },
          {
            text: "請快速辨識這張圖片內容，簡潔說出那是什麼東西，並標出畫面中 2 到 3 個最顯眼的物體中心點百分比座標（x, y 為 12 到 88）。用臺灣繁體中文輸出精簡 JSON，不要使用表情符號或 markdown。",
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `${styleCfg.system} 保持簡潔有力：spokenSummary 控制在 1 到 2 句短句；hotspots 提供 2 到 3 個主要物體座標與各 1 句介紹。`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "主要物體或場景的精準繁體中文名稱。",
            },
            englishName: {
              type: Type.STRING,
              description: "簡潔英文名稱。",
            },
            category: {
              type: Type.STRING,
              description: "簡短分類名稱。",
            },
            spokenSummary: {
              type: Type.STRING,
              description: "1 到 2 句自然口語解說，適合直接朗讀。",
            },
            soundscape: {
              type: Type.STRING,
              description: "1 句簡短的畫面聲景聯想。",
            },
            funFact: {
              type: Type.STRING,
              description: "1 句趣味知識或觀察亮點。",
            },
            hotspots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: {
                    type: Type.STRING,
                    description: "4到8字物件名稱。",
                  },
                  description: {
                    type: Type.STRING,
                    description: "1句話介紹。",
                  },
                  x: {
                    type: Type.NUMBER,
                    description: "水平百分比（12 到 88）。",
                  },
                  y: {
                    type: Type.NUMBER,
                    description: "垂直百分比（12 到 88）。",
                  },
                },
                required: ["label", "description", "x", "y"],
              },
              description: "2 到 3 個互動式物體標註點。",
            },
            followUpSuggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2 個簡短追問問題。",
            },
          },
          required: [
            "title",
            "englishName",
            "category",
            "spokenSummary",
            "soundscape",
            "funFact",
            "hotspots",
            "followUpSuggestions",
          ],
        },
      },
    };
  };

  const sanitizeRecognitionPayload = (rawText: string) => {
    const parsed = JSON.parse(rawText) as {
      title?: string;
      spokenSummary?: string;
      hotspots?: Array<{ label: string; description: string; x: number; y: number }>;
      [key: string]: unknown;
    };

    const sanitizedHotspots = Array.isArray(parsed.hotspots)
      ? parsed.hotspots.slice(0, 3).map((spot, index) => ({
          id: `spot-${index + 1}`,
          label: String(spot.label || `物件 ${index + 1}`),
          description: String(spot.description || ""),
          x: Math.min(88, Math.max(12, Number(spot.x) || 50)),
          y: Math.min(88, Math.max(12, Number(spot.y) || 50)),
        }))
      : [];

    return {
      ...parsed,
      hotspots: sanitizedHotspots,
    };
  };

  app.post("/api/recognize", async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, narratorStyle } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        narratorStyle?: string;
      };

      if (typeof imageBase64 !== "string" || imageBase64.length < 16) {
        res.status(400).json({ error: "請提供有效的圖片資料。" });
        return;
      }

      const normalizedMime =
        typeof mimeType === "string" && ALLOWED_IMAGE_MIME.has(mimeType.toLowerCase())
          ? mimeType.toLowerCase()
          : "image/jpeg";

      const ai = getAiClient();
      const response = await withRetry(() =>
        ai.models.generateContent(
          buildRecognitionRequest(imageBase64, normalizedMime, narratorStyle)
        )
      );

      const rawText = (response.text ?? "{}").trim();
      res.json(sanitizeRecognitionPayload(rawText));
    } catch (err) {
      console.error("[/api/recognize error]", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/recognize-and-speak", async (req: Request, res: Response) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Accel-Buffering", "no");

    const writeLine = (payload: unknown) => {
      res.write(JSON.stringify(payload) + "\n");
    };

    try {
      const { imageBase64, mimeType, narratorStyle, voiceName, includeAudio } =
        req.body as {
          imageBase64?: string;
          mimeType?: string;
          narratorStyle?: string;
          voiceName?: string;
          includeAudio?: boolean;
        };

      if (typeof imageBase64 !== "string" || imageBase64.length < 16) {
        res.status(400);
        writeLine({ type: "error", error: "請提供有效的圖片資料。" });
        res.end();
        return;
      }

      const normalizedMime =
        typeof mimeType === "string" && ALLOWED_IMAGE_MIME.has(mimeType.toLowerCase())
          ? mimeType.toLowerCase()
          : "image/jpeg";

      const ai = getAiClient();
      const recResponse = await withRetry(() =>
        ai.models.generateContent(
          buildRecognitionRequest(imageBase64, normalizedMime, narratorStyle)
        )
      );

      const rawText = (recResponse.text ?? "{}").trim();
      const recognition = sanitizeRecognitionPayload(rawText);
      writeLine({ type: "recognition", data: recognition });

      if (includeAudio && recognition.spokenSummary) {
        const narration =
          narratorStyle === "monologue"
            ? String(recognition.spokenSummary)
            : `${String(recognition.title || "")}。${String(recognition.spokenSummary)}`;

        const selectedVoice =
          typeof voiceName === "string" && ALLOWED_VOICES.has(voiceName)
            ? voiceName
            : "Kore";
        const styleCfg = getStyleConfig(narratorStyle);

        try {
          const ttsResponse = await withRetry(() =>
            ai.models.generateContent({
              model: "gemini-3.8-flash-lite-tts",
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: narration.trim().slice(0, 1200),
                      speechMetadata: {
                        style: styleCfg.voiceStyle,
                      },
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: selectedVoice },
                  },
                },
              },
            })
          );

          const inlineData = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (inlineData?.data) {
            writeLine({
              type: "audio",
              text: narration,
              audioBase64: inlineData.data,
              mimeType: inlineData.mimeType || "audio/wav",
            });
          }
        } catch (ttsErr) {
          console.error("[/api/recognize-and-speak tts error]", ttsErr);
          writeLine({
            type: "audio_error",
            error: "語音合成逾時，將改用瀏覽器語音播放。",
          });
        }
      }

      res.end();
    } catch (err) {
      console.error("[/api/recognize-and-speak error]", err);
      const { message } = formatApiError(err);
      writeLine({ type: "error", error: message });
      res.end();
    }
  });

  app.post("/api/speak", async (req: Request, res: Response) => {
    try {
      const { text, voiceName, narratorStyle } = req.body as {
        text?: string;
        voiceName?: string;
        narratorStyle?: string;
      };

      if (typeof text !== "string" || text.trim().length === 0) {
        res.status(400).json({ error: "缺少欲朗讀的文字內容。" });
        return;
      }

      const cleanText = text.trim().slice(0, 1200);
      const selectedVoice =
        typeof voiceName === "string" && ALLOWED_VOICES.has(voiceName)
          ? voiceName
          : "Kore";
      const styleCfg = getStyleConfig(narratorStyle);

      const ai = getAiClient();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style: styleCfg.voiceStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        })
      );

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inlineData?.data) {
        res.status(502).json({ error: "語音生成未回傳音訊資料。" });
        return;
      }

      res.json({
        audioBase64: inlineData.data,
        mimeType: inlineData.mimeType || "audio/wav",
      });
    } catch (err) {
      console.error("[/api/speak error]", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/ask", async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, question, narratorStyle } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        question?: string;
        narratorStyle?: string;
      };

      if (typeof imageBase64 !== "string" || imageBase64.length < 16) {
        res.status(400).json({ error: "請先選擇或上傳圖片。" });
        return;
      }
      if (typeof question !== "string" || question.trim().length === 0) {
        res.status(400).json({ error: "請輸入想詢問圖片的問題。" });
        return;
      }

      const normalizedMime =
        typeof mimeType === "string" && ALLOWED_IMAGE_MIME.has(mimeType.toLowerCase())
          ? mimeType.toLowerCase()
          : "image/jpeg";

      const styleCfg = getStyleConfig(narratorStyle);
      const ai = getAiClient();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: imageBase64,
                },
              },
              {
                text: question.trim().slice(0, 400),
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `${styleCfg.system} 請保持此說話風格回答使用者針對這張圖片的提問，回答控制在 2 句繁體中文內，自然流暢適合直接朗讀；若圖片中無法確認該細節，請誠實說明。`,
          },
        })
      );

      const answer = (response.text ?? "").trim();
      if (!answer) {
        res.status(502).json({ error: "未能取得回覆內容，請再試一次。" });
        return;
      }

      res.json({ answer });
    } catch (err) {
      console.error("[/api/ask error]", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
