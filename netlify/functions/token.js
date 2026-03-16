exports.handler = async function () {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          error: "OPENAI_API_KEY가 Netlify 환경변수에 없습니다."
        })
      };
    }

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
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(sessionConfig)
    });

    const raw = await response.text();

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return {
        statusCode: 500,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          error: "OpenAI 응답이 JSON이 아닙니다.",
          raw
        })
      };
    }

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          error: "OpenAI client secret 발급 실패",
          details: data
        })
      };
    }

    // OpenAI 문서상 현재 응답은 client_secret.value 형태입니다.
    // 다만 이전 테스트에서 value 최상위로 보인 적이 있어 둘 다 허용합니다.
    const tokenPayload = data.client_secret
      ? data.client_secret
      : data.value
      ? { value: data.value, expires_at: data.expires_at }
      : null;

    if (!tokenPayload?.value) {
      return {
        statusCode: 500,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          error: "token value가 없습니다.",
          details: data
        })
      };
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      },
      body: JSON.stringify(tokenPayload)
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        error: error?.message || "Failed to generate ephemeral token"
      })
    };
  }
};