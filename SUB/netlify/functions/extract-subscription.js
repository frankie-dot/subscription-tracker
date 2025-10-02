exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const { emailText, fileData } = JSON.parse(event.body);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: fileData ? 2000 : 1000,
        messages: fileData ? fileData.messages : [
          {
            role: "user",
            content: `Extract subscription information from this email text. Return ONLY a valid JSON object with no other text or markdown formatting.

Email text:
${emailText}

Return this exact structure:
{
  "name": "subscription service name",
  "amount": "dollar amount as number only",
  "currency": "the actual currency code from the email (USD, AUD, EUR, etc.)",
  "nextDueDate": "YYYY-MM-DD format or null if not found",
  "frequency": "monthly, yearly, weekly, or unknown",
  "category": "streaming, software, gaming, fitness, etc",
  "unsubscribeLink": "full URL or null if not found",
  "cardLast4": "last 4 digits of credit card or null if not found"
}

If you cannot extract the information, return null for that field. DO NOT include any text outside the JSON object.`
          }
        ]
      })
    });

    const data = await response.json();
    
    return {
      statusCode: 200,
      body: JSON.stringify(data)
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};
