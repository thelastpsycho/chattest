import { NextRequest, NextResponse } from 'next/server';
import { GuestState } from '@/lib/types';
import { buildLeadEmail } from '@/lib/email';

// n8n webhook configuration
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'https://workflow.anvayabali.com/webhook/pre-arrival-email';

export async function POST(request: NextRequest) {
  try {
    const state: GuestState = await request.json();

    console.log('=== SUBMIT REQUEST START ===');
    console.log('Guest:', state.name, state.email);
    console.log('Sending to n8n webhook:', N8N_WEBHOOK_URL);

    // Calculate subtotal
    const subtotal = state.services
      .filter(s => s.selected)
      .reduce((sum, s) => sum + s.lineTotal, 0);

    // Build lead email
    const leadEmail = {
      guest: {
        name: state.name,
        email: state.email,
        timestamp: new Date().toISOString(),
      },
      preferences: state.preferences,
      services: state.services,
      upgrade: state.upgrade,
      subtotal,
      transcript: state.transcript,
    };

    const htmlBody = buildLeadEmail(leadEmail);

    // Prepare payload for n8n
    const webhookPayload = {
      email: process.env.LEAD_EMAIL || 'stay@theanvayabali.com',
      subject: `New pre-arrival request — ${state.name}`,
      htmlBody: htmlBody,
      guestName: state.name,
      guestEmail: state.email,
    };

    // Test mode: skip n8n call
    if (process.env.SKIP_SMTP === 'true') {
      console.log('⚠️ SKIP_SMTP=true - Would send to n8n webhook');
      console.log('📧 Email content (first 500 chars):', htmlBody.substring(0, 500) + '...');
      console.log('=== SUBMIT SUCCESS (TEST MODE) ===');
      return NextResponse.json({ success: true, testMode: true });
    }

    console.log('Sending webhook payload to n8n...');

    // Send to n8n webhook with timeout
    const response = await Promise.race([
      fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(webhookPayload),
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('n8n webhook timeout after 15 seconds')), 15000)
      ),
    ]);

    if (!response.ok) {
      throw new Error(`n8n webhook returned ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    console.log('✓ n8n webhook processed successfully:', result);
    console.log('=== SUBMIT REQUEST END ===');

    return NextResponse.json({ success: true, n8nResult: result });
  } catch (error) {
    console.error('=== SUBMIT ERROR ===');
    console.error('Error type:', error instanceof Error ? error.constructor.name : typeof error);
    console.error('Error message:', error instanceof Error ? error.message : String(error));
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack');
    console.error('=== END SUBMIT ERROR ===');

    // Provide more specific error message
    let errorMessage = 'Failed to submit request';
    if (error instanceof Error) {
      if (error.message.includes('timeout')) {
        errorMessage = 'Connection timeout - n8n server not responding';
      } else if (error.message.includes('ECONNREFUSED')) {
        errorMessage = 'Connection refused - n8n server not reachable';
      } else if (error.message.includes('ENOTFOUND')) {
        errorMessage = 'n8n host not found - check N8N_WEBHOOK_URL';
      } else if (error.message.includes('webhook returned')) {
        errorMessage = 'n8n webhook error - check workflow configuration';
      }
    }

    return NextResponse.json(
      {
        error: errorMessage,
        details: error instanceof Error ? error.message : 'Unknown error',
        type: error instanceof Error ? error.constructor.name : typeof error
      },
      { status: 500 }
    );
  }
}
