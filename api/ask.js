
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Gemini API key is missing" });
  }

  const { temperature, ph, turbidity_voltage } = req.body || {};

  const readings = {
    temperature: Number(temperature),
    ph: Number(ph),
    turbidity_voltage: Number(turbidity_voltage)
  };

  if (
    !Number.isFinite(readings.temperature) ||
    !Number.isFinite(readings.ph) ||
    !Number.isFinite(readings.turbidity_voltage)
  ) {
    return res.status(400).json({ error: "Invalid sensor readings" });
  }

  const prompt = `
You are the water-monitoring assistant for ShrimpSense.

Analyse these shrimp pond sensor readings:
Temperature: ${readings.temperature} °C
pH: ${readings.ph}
Turbidity sensor voltage: ${readings.turbidity_voltage} V

Explain:
1. What the readings indicate.
2. Any values outside the configured monitoring limits.
3. Practical checks the farmer can perform.
4. Whether further water testing is recommended.

Be concise, clear and cautious.
Do not diagnose shrimp diseases or recommend chemical dosing.
Turbidity voltage is not an NTU measurement.
These readings alone cannot establish overall pond safety.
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
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 500
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(502).json({
        error: "Gemini could not process the readings"
      });
    }

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("") || "No response generated.";

    return res.status(200).json({ answer });

  } catch (error) {
    console.error("Server error:", error);
    return res.status(500).json({ error: "Server error" });
  }
}
