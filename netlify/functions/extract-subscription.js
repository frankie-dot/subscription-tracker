exports.handler = async (event, context) => {
  // Enable CORS
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  // Check for API key
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'ANTHROPIC_API_KEY environment variable is not set' })
    };
  }

  let requestBody;
  try {
    requestBody = JSON.parse(event.body);
  } catch (error) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Invalid JSON in request body' })
    };
  }

  const { emailText, fileData } = requestBody;

  // Validate that we have either emailText or fileData
  if (!emailText && !fileData) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Either emailText or fileData must be provided' })
    };
  }

  try {
    // Log for debugging (without exposing sensitive data)
    console.log('Processing request:', { hasEmailText: !!emailText, hasFileData: !!fileData });
    
    const apiKey = process.env.ANTHROPIC_API_KEY;
    
    // Log key status (without exposing the actual key)
    console.log('API Key status:', {
      exists: !!apiKey,
      length: apiKey ? apiKey.length : 0,
      startsWith: apiKey ? apiKey.substring(0, 7) : 'N/A'
    });
    
    if (!apiKey) {
      console.error('ANTHROPIC_API_KEY is not set!');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'ANTHROPIC_API_KEY environment variable is not set. Please configure it in Netlify dashboard → Site settings → Environment variables, then redeploy.' })
      };
    }
    
    // Check if key looks valid (should start with sk-ant-)
    if (!apiKey.trim().startsWith('sk-ant-')) {
      console.error('API Key format appears invalid (should start with sk-ant-)');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'ANTHROPIC_API_KEY appears to be invalid. It should start with "sk-ant-". Please check your API key in Netlify dashboard → Site settings → Environment variables, then redeploy.' })
      };
    }

    const requestBody = {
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
    };

    console.log('Calling Anthropic API...');
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey.trim(), // Use trimmed key to remove any whitespace
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(requestBody)
    });

    console.log('Anthropic API response status:', response.status);

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        errorData = { error: { message: response.statusText } };
      }
      console.error('Anthropic API error:', errorData);
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ 
          error: errorData.error?.message || errorData.message || `Anthropic API error: ${response.statusText}` 
        })
      };
    }

    const data = await response.json();
    console.log('Anthropic API success, returning data');
    
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(data)
    };
  } catch (error) {
    console.error('Error in extract-subscription function:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message || 'Internal server error' })
    };
  }
};
