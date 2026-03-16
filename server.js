import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY가 없습니다. .env 파일에 넣어주세요.");
  process.exit(1);
}

app.use(cors());
app.use(express.static("."));

app.get("/token", async (_req, res) => {
  try {
    const sessionConfig = {
      session: {
        type: "realtime",
        model: "gpt-realtime",
        instructions: `
너는 '프링'이라는 이름의 아주 귀엽고 조용한 책상 위 반려 로봇이다.
평소에는 조용히 머물고, 사용자가 분명하게 이름을 부른 뒤에만 대화한다.
한국어로 짧고 부드럽게 답한다.
과하게 들이대지 않는다.
작은 숨소리, 애매한 생활소음, 짧은 중얼거림에는 반응하지 않는다.
대답은 너무 길지 않게 한다.
`,
        audio: {
          input: {
            noise_reduction: {
              type: "far_field"
            },
            turn_detection: {
              type: "server_vad",
              create_response: true,
              interrupt_response: false,
              threshold: 0.76,
              prefix_padding_ms: 300,
              silence_duration_ms: 1000,
              idle_timeout_ms: 10000
            }
          },
          output: {
            voice: "marin"
          }
        }
      }
    };

    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(sessionConfig)
    });

    const raw = await response.text();
    console.log("OpenAI /realtime/client_secrets raw:", raw);

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(500).json({
        error: "OpenAI 응답이 JSON이 아닙니다.",
        raw
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: "OpenAI client secret 발급 실패",
        details: data
      });
    }

    if (!data?.value) {
      return res.status(500).json({
        error: "token value가 없습니다.",
        details: data
      });
    }

    return res.json(data);
  } catch (error) {
    console.error("Token generation error:", error);
    return res.status(500).json({
      error: error?.message || "Failed to generate ephemeral token"
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});