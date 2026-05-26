import { NextResponse } from 'next/server'

export const runtime = 'edge'

export async function POST(req: Request) {
  try {
    const { appliance, problem } = await req.json()

    if (!appliance || !problem) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: appliance and problem" },
        { status: 400 }
      )
    }

    const apiKey = process.env.DEEPSEEK_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "Server configuration error: DEEPSEEK_API_KEY is missing" },
        { status: 500 }
      )
    }

    const cleanApiKey = apiKey.replace(/['"]/g, '').trim()

    // Calling the official DeepSeek API with streaming enabled
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cleanApiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'user',
            content: `You are an expert appliance repair assistant. Provide a professional, concise, step-by-step diagnostic plan for a technician troubleshooting a ${appliance} with the following problem: "${problem}". Provide clear, actionable bullet points.`
          }
        ],
        stream: true // Enables word-by-word streaming response
      })
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("DeepSeek API Error:", errorData)
      return NextResponse.json(
        { success: false, error: "Failed to communicate with DeepSeek AI service" },
        { status: response.status }
      )
    }

    const encoder = new TextEncoder()
    const decoder = new TextDecoder()

    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader()
        if (!reader) {
          controller.close()
          return
        }

        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            const chunk = decoder.decode(value, { stream: true })
            // DeepSeek sends chunks in Server-Sent Events (SSE) format: "data: {...}"
            const lines = chunk.split('\n')
            
            for (const line of lines) {
              const cleanedLine = line.trim()
              if (!cleanedLine || cleanedLine === 'data: [DONE]') continue
              
              if (cleanedLine.startsWith('data: ')) {
                try {
                  const parsed = JSON.parse(cleanedLine.slice(6))
                  const content = parsed.choices?.[0]?.delta?.content || ''
                  if (content) {
                    controller.enqueue(encoder.encode(content))
                  }
                } catch (e) {
                  // Ignore partial parsing errors for incomplete stream lines
                }
              }
            }
          }
        } catch (error) {
          controller.error(error)
        } finally {
          controller.close()
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
      },
    })

  } catch (error: any) {
    console.error('AI Routing Critical Error:', error)
    return NextResponse.json(
      { success: false, error: error?.message || "Internal Server Error" },
      { status: 500 }
    )
  }
}