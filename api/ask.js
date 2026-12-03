
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is missing from Vercel Environment Variables."
    });
  }

  const { temperature, ph, turbidity_voltage } = req.body || {};

  if (
    !Number.isFinite(Number(temperature)) ||
    !Number.isFinite(Number(ph)) ||
    !Number.isFinite(Number(turbidity_voltage))
  ) {
    return res.status(400).json({
      error: "Invalid or missing sensor readings."
    });
  }

  const prompt = `
You are ShrimpSense AI, an assistant for shrimp pond water monitoring.

Analyse these sensor readings:
Temperature: ${temperature} °C
pH: ${ph}
Turbidity sensor voltage: ${turbidity_voltage} V

Give:
1. A simple explanation of the readings.
2. Values that may need attention.
3. Practical checks the farmer can perform.
4. Whether additional water testing is recommended.

Use clear, simple English.
Do not diagnose shrimp diseases.
Do not recommend chemical dosing.
Do not describe turbidity voltage as NTU.
Do not claim these readings alone prove pond water is safe.
`;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 500
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", response.status, data);

      return res.status(502).json({
        error: `Gemini API returned HTTP ${response.status}: ${
          data.error?.message || data.error?.status || "Unknown provider error"
        }`
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!answer) {
      return res.status(502).json({
        error: "Gemini returned an empty response."
      });
    }

    return res.status(200).json({ answer });

  } catch (error) {
    console.error("Server error:", error);

    return res.status(500).json({
      error: "Server connection error. Check the Vercel deployment."
    });
  }
}
