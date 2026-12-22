# Acme Cloud — Refund & SLA Policy (Sample)

## Refund Policy
- New Pro Plan subscribers may request a full refund within **14 days** of their initial purchase.
- Duplicate charges or unauthorized transactions are reviewed manually by our billing team and refunded within 5–7 business days once verified.
- Partial-month refunds are not automatically issued for mid-cycle cancellations unless approved by a human support agent.

## API Rate Limits & Technical Troubleshooting
- Starter Plan API limit: not included.
- Pro Plan API limit: 120 requests/minute per API key.
- If you receive a `429 Too Many Requests` error, wait 60 seconds and implement exponential backoff.
- If webhooks fail to deliver, check your endpoint returns HTTP `200 OK` within 5 seconds.

## Escalation Guidelines
- Any billing dispute, refund approval, security incident, account lockout, or repeated API outage must be escalated to a human support ticket.
