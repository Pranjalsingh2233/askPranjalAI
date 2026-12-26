require("dotenv").config();

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

const callChatCompletion = async ({ url, apiKey, body, provider }) => {
  if (!apiKey) {
    throw new Error(`${provider} API key is missing`);
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`${provider} request failed: ${errMsg}`);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`${provider} returned an empty response`);
  }

  return content;
};

module.exports.getOpenAIApiRes = async (input) => {
  const messages = Array.isArray(input)
    ? input
    : [{ role: "user", content: input }];

  try {
    return await callChatCompletion({
      url: OPENAI_URL,
      apiKey: process.env.OPENAI_API_KEY,
      body: {
        model: "gpt-4o-mini",
        messages,
      },
      provider: "OpenAI",
    });
  } catch (openAiErr) {
    console.error("OpenAI failed, falling back to Gemini:", openAiErr.message);

    try {
      return await callChatCompletion({
        url: GEMINI_URL,
        apiKey: process.env.GEMINI_API_KEY,
        body: {
          model: "gemini-3.5-flash-lite",
          messages,
        },
        provider: "Gemini",
      });
    } catch (geminiErr) {
      console.error("Gemini fallback also failed:", geminiErr.message);
      throw new Error(
        `Both OpenAI and Gemini failed (${openAiErr.message}; ${geminiErr.message})`
      );
    }
  }
};
