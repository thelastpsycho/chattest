import { LeadEmail } from './types';
import { SERVICE_CATALOG } from './catalog';
import { formatIDR } from './money';

export function buildLeadEmail(lead: LeadEmail): string {
  const { guest, preferences, services, upgrade, subtotal, transcript } = lead;

  // Format timestamp in Asia/Makassar (WITA)
  const timestamp = new Date(guest.timestamp).toLocaleString('en-ID', {
    timeZone: 'Asia/Makassar',
    dateStyle: 'full',
    timeStyle: 'long',
  });

  // Build services table HTML
  const servicesRows = services
    .filter(s => s.selected)
    .map(service => {
      const catalogService = SERVICE_CATALOG.find(c => c.id === service.serviceId);
      if (!catalogService) return '';

      const valuesHtml = Object.entries(service.values)
        .map(([key, value]) => {
          const field = catalogService.captureFields.find(f => f.key === key);
          const label = field?.label || key;
          return `<div><strong>${label}:</strong> ${value}</div>`;
        })
        .join('');

      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e6dccb;">
            <strong>${catalogService.name}</strong>
            <div style="font-size: 0.9em; color: #666; margin-top: 4px;">${valuesHtml}</div>
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e6dccb; text-align: right;">
            ${catalogService.price ? formatIDR(service.lineTotal) : 'Concierge to confirm'}
          </td>
        </tr>
      `;
    })
    .join('');

  // Build transcript HTML
  const transcriptHtml = transcript
    .map(msg => {
      const time = new Date(msg.timestamp).toLocaleTimeString('en-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const role = msg.role === 'guest' ? 'Guest' : 'Concierge';
      return `
        <div style="margin-bottom: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px;">
          <div style="font-size: 0.85em; color: #888; margin-bottom: 4px;">
            <strong>${role}</strong> · ${time}
          </div>
          <div style="white-space: pre-wrap;">${msg.content}</div>
        </div>
      `;
    })
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {
      font-family: 'Nunito Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background: #F5F1E8;
      color: #2C3E50;
      line-height: 1.6;
    }
    h1 {
      color: #506b7b;
      font-size: 1.75rem;
      font-weight: 700;
      margin-bottom: 8px;
    }
    h2 {
      color: #506b7b;
      font-size: 1.5rem;
      font-weight: 700;
      margin-top: 24px;
      border-bottom: 2px solid #506b7b;
      padding-bottom: 8px;
    }
    table { width: 100%; border-collapse: collapse; }
    th {
      text-align: left;
      padding: 12px 8px;
      background: #FFFFFF;
      border-bottom: 2px solid #506b7b;
      font-weight: 700;
      color: #506b7b;
    }
    td {
      padding: 12px 8px;
      border-bottom: 1px solid #E8E4DD;
    }
    .subtotal {
      font-size: 1.1em;
      font-weight: bold;
      text-align: right;
      padding: 16px;
      background: #FFFFFF;
      color: #506b7b;
    }
    .label { font-weight: bold; color: #506b7b; }
    .value { margin-left: 8px; color: #2C3E50; }
  </style>
</head>
<body>
  <div style="background: #FFFFFF; padding: 24px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
    <h1>New Pre-Arrival Request</h1>

    <h2>Guest Information</h2>
    <div><span class="label">Name:</span><span class="value">${guest.name}</span></div>
    <div><span class="label">Email:</span><span class="value">${guest.email}</span></div>
    <div><span class="label">Submitted:</span><span class="value">${timestamp}</span></div>

    <h2>Stay Preferences</h2>
    <div><span class="label">Bedding:</span><span class="value">${preferences.bedding}</span></div>
    <div><span class="label">Dietary/Allergies:</span><span class="value">${preferences.dietary || 'None'}</span></div>
    <div><span class="label">Occasion:</span><span class="value">${preferences.occasion}${preferences.occasionOther ? ` (${preferences.occasionOther})` : ''}</span></div>

    <h2>Requested Services</h2>
    <table>
      <thead>
        <tr>
          <th>Service</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${servicesRows || '<tr><td colspan="2" style="padding: 12px; text-align: center; color: #888;">No services selected</td></tr>'}
      </tbody>
    </table>
    <div class="subtotal">
      Subtotal: ${formatIDR(subtotal)}
    </div>

    <h2>Room Upgrade</h2>
    ${upgrade.interested
      ? `<div><span class="label">Interested:</span><span class="value">Yes</span></div>
         <div><span class="label">Target category:</span><span class="value">${upgrade.targetCategory || 'Not specified'}</span> (Concierge to confirm availability and rate)</div>`
      : '<div><span class="value">Not requested</span></div>'
    }

    <h2>Full Transcript</h2>
    <div style="background: #F5F1E8; padding: 12px; border-radius: 8px; border: 1px solid #E8E4DD;">
      ${transcriptHtml}
    </div>

    <hr style="margin: 32px 0; border: none; border-top: 1px solid #E8E4DD;">

    <p style="font-size: 0.9em; color: #506b7b;">
      This request was submitted via The Anvaya Pre-Arrival Concierge Chat.
      A human concierge should follow up to confirm availability and finalize payment.
    </p>
  </div>
</body>
</html>
  `.trim();
}
