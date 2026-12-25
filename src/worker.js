/**
 * FluxSentinel Cloudflare Worker
 * Serves static assets via env.ASSETS and handles POST /api/contact via Resend API.
 *
 * Required Cloudflare Secret:
 *   RESEND_API_KEY - API key from https://resend.com with fluxsentinel.com verified
 *
 * Optional Environment Variables (defaults set in wrangler.jsonc):
 *   CONTACT_TO_EMAIL   - Destination inbox (default: info@fluxsentinel.com)
 *   CONTACT_FROM_EMAIL - Verified sender address (default: FluxSentinel Website <noreply@fluxsentinel.com>)
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeField(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function getResendApiKey(env) {
  if (typeof env.RESEND_API_KEY === "string" && env.RESEND_API_KEY.trim()) {
    return env.RESEND_API_KEY.trim();
  }
  for (const [key, value] of Object.entries(env || {})) {
    if (key.trim().toUpperCase() === "RESEND_API_KEY" && typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

async function handleContactPost(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON request body." }, 400);
  }

  // Honeypot field: silently accept bot submissions without sending email
  if (body.website && String(body.website).trim() !== "") {
    return jsonResponse({
      ok: true,
      message: "Thank you — your inquiry has been received."
    });
  }

  const name = sanitizeField(body.name, 120);
  const company = sanitizeField(body.company, 160);
  const email = sanitizeField(body.email, 200);
  const topic = sanitizeField(body.topic || "General Technical Inquiry", 160);
  const platform = sanitizeField(body.platform || "Not specified", 160);
  const message = sanitizeField(body.message, 5000);

  if (!name || !email || !message) {
    return jsonResponse(
      { ok: false, error: "Please complete your name, work email, and technical summary." },
      400
    );
  }

  if (!EMAIL_PATTERN.test(email)) {
    return jsonResponse({ ok: false, error: "Please enter a valid email address." }, 400);
  }

  const resendApiKey = getResendApiKey(env);
  if (!resendApiKey) {
    console.error("Missing RESEND_API_KEY secret in Cloudflare Worker environment.");
    return jsonResponse(
      {
        ok: false,
        error: "Direct form email is not activated yet. Please email info@fluxsentinel.com directly."
      },
      503
    );
  }

  const toEmail = env.CONTACT_TO_EMAIL || "info@fluxsentinel.com";
  const fromEmail = env.CONTACT_FROM_EMAIL || "FluxSentinel Website <noreply@fluxsentinel.com>";
  const subject = `[FluxSentinel Inquiry] ${topic}${company ? ` - ${company}` : ""}`;

  const textBody = [
    "New FluxSentinel Website Technical Inquiry",
    "==========================================",
    `Name: ${name}`,
    `Company: ${company || "N/A"}`,
    `Email: ${email}`,
    `Focus Area: ${topic}`,
    `Target Silicon / Platform: ${platform}`,
    "",
    "Technical Summary:",
    message
  ].join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 640px;">
      <h2 style="margin: 0 0 16px; color: #0f172a;">New FluxSentinel Technical Inquiry</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
        <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600; width: 180px;">Name</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(name)}</td></tr>
        <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Company</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(company || "N/A")}</td></tr>
        <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Work Email</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
        <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Primary Focus Area</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(topic)}</td></tr>
        <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Target Platform</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${escapeHtml(platform)}</td></tr>
      </table>
      <h3 style="margin: 0 0 8px; font-size: 15px; color: #1d4ed8;">Technical Summary</h3>
      <div style="padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${escapeHtml(message)}</div>
    </div>
  `;

  try {
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject,
        text: textBody,
        html: htmlBody
      })
    });

    if (!resendRes.ok) {
      const errorText = await resendRes.text();
      console.error("Resend API error:", resendRes.status, errorText);
      let detail = "";
      try {
        const parsed = JSON.parse(errorText);
        if (parsed && parsed.message) detail = ` (${parsed.message})`;
      } catch {
        // ignore non-JSON error body
      }
      return jsonResponse(
        {
          ok: false,
          error: `Unable to deliver inquiry right now${detail}. Please email info@fluxsentinel.com directly.`
        },
        502
      );
    }

    return jsonResponse({
      ok: true,
      message: "Thank you — your technical inquiry has been sent to FluxSentinel. We will reply shortly."
    });
  } catch (err) {
    console.error("Failed to call Resend API:", err);
    return jsonResponse(
      {
        ok: false,
        error: "Network error while sending inquiry. Please email info@fluxsentinel.com directly."
      },
      502
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Consolidate apex domain GET/HEAD requests to canonical www host for SEO
    if (url.hostname === "fluxsentinel.com" && (request.method === "GET" || request.method === "HEAD")) {
      const canonical = new URL(request.url);
      canonical.hostname = "www.fluxsentinel.com";
      return Response.redirect(canonical.toString(), 301);
    }

    if (url.pathname === "/api/contact") {
      if (request.method === "POST") {
        return handleContactPost(request, env);
      }
      return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  }
};
