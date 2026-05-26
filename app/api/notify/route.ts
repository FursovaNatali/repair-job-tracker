import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  try {
    const { customer, appliance, problem, status } = await req.json()

    if (!process.env.RESEND_API_KEY) {
      console.error("CONFIG ERROR: process.env.RESEND_API_KEY is undefined!");
      return NextResponse.json({ success: false, error: "API key missing" }, { status: 500 })
    }

    const cleanApiKey = process.env.RESEND_API_KEY.replace(/['"]/g, '').trim()

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cleanApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'onboarding@resend.dev',
        to: 'fursovanatasha13@gmail.com',
        subject: 'New Repair Job Created',
        html: `
          <h2>New Repair Job</h2>
          <p><strong>Customer:</strong> ${customer}</p>
          <p><strong>Appliance:</strong> ${appliance}</p>
          <p><strong>Problem:</strong> ${problem}</p>
          <p><strong>Status:</strong> ${status}</p>
        `,
      }),
    })

    const resendData = await resendResponse.json()

    if (!resendResponse.ok) {
      console.error("RESEND DIRECT API ERROR:", resendData)
      return NextResponse.json({ success: false, error: resendData }, { status: resendResponse.status })
    }

    console.log("EMAIL SENT SUCCESSFULLY:", resendData)
    return NextResponse.json({ success: true, data: resendData })

  } catch (error: any) {
    console.error('CRITICAL SERVER ERROR:', error)
    return NextResponse.json(
      { success: false, error: error?.message || error },
      { status: 500 }
    )
  }
}