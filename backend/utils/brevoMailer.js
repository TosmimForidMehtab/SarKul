import validator from "validator";
import { ApiError } from "./ApiError.js";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const REQUEST_TIMEOUT_MS = 10000;

const DEFAULT_BREVO_SENDER_EMAIL = "mdfaizanhashmi3@gmail.com";
const DEFAULT_BREVO_SENDER_NAME = "Sarkul Technology Private Limited";

const getBrevoConfig = () => ({
    apiKey: process.env.BREVO_API_KEY,
    senderEmail: process.env.BREVO_SENDER_EMAIL || DEFAULT_BREVO_SENDER_EMAIL,
    senderName: process.env.BREVO_SENDER_NAME || DEFAULT_BREVO_SENDER_NAME,
});

const ACTION_LABELS = {
    serviceAndClose: "Service and Close",
    cancelAndClose: "Cancel and Close",
    customerDependence: "Customer Dependence",
    oemPending: "OEM Pending",
    replace: "Part Replace",
    required: "Part Required",
    pending: "Part Pending",
    chargeable: "Chargeable",
};

const escapeHtml = (value) => {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const formatActionLabel = (action, itemStatus) => {
    const key = action || itemStatus;
    if (!key) return "Service Completed";
    return ACTION_LABELS[key] || key;
};

const resolveEngineerNames = (call) => {
    if (Array.isArray(call?.engineersAssigned) && call.engineersAssigned.length > 0) {
        const names = call.engineersAssigned
            .map((eng) =>
                typeof eng === "object" && eng !== null
                    ? eng.employeeName || eng.engineerName || ""
                    : ""
            )
            .filter(Boolean);
        if (names.length > 0) return names.join(", ");
    }
    return call?.engineerName || "Support Team";
};

export const buildCallClosedTemplate = ({
    callId,
    customerName,
    itemName,
    category,
    serialNumber,
    itemModelNumber,
    engineerName,
    engineerRemark,
    action,
    itemStatus,
    closedAt,
}) => {
    const formattedDate = closedAt
        ? new Date(closedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
          })
        : new Date().toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
          });

    const resolvedAction = formatActionLabel(action, itemStatus);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Service Call Closed - ${escapeHtml(callId)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f7fa;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f7fa;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#1a2b4a;padding:24px 28px;text-align:left;">
              <h1 style="margin:0;color:#48CCAC;font-size:22px;letter-spacing:0.4px;">Sarkul Technology Private Limited</h1>
              <p style="margin:6px 0 0;color:#cbd5e1;font-size:13px;">Field Service Update &bull; Ticket Closure Confirmation</p>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 28px 8px;">
              <span style="display:inline-block;background-color:#dcfce7;color:#166534;font-size:12px;font-weight:bold;padding:6px 12px;border-radius:999px;text-transform:uppercase;">
                Call Closed
              </span>
              <h2 style="margin:14px 0 8px;font-size:20px;color:#0f172a;">
                Hello ${escapeHtml(customerName || "Valued Customer")},
              </h2>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">
                Your service request <strong>#${escapeHtml(callId)}</strong> has been resolved and marked as closed. Below is a summary of the service details.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                <tr style="background-color:#f8fafc;">
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;width:40%;">Call ID</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;font-weight:bold;border-bottom:1px solid #e2e8f0;">#${escapeHtml(callId)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Category / Group</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(category || "N/A")} &mdash; ${escapeHtml(itemName || "N/A")}</td>
                </tr>
                <tr style="background-color:#f8fafc;">
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Model / Serial No.</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(itemModelNumber || "N/A")} / ${escapeHtml(serialNumber || "N/A")}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Assigned Engineer</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(engineerName || "Support Team")}</td>
                </tr>
                <tr style="background-color:#f8fafc;">
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Resolution / Action</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(resolvedAction)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Engineer Remarks</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(engineerRemark || "Issue resolved.")}</td>
                </tr>
                <tr style="background-color:#f8fafc;">
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;">Closed On</td>
                  <td style="padding:10px 14px;font-size:13px;color:#0f172a;">${escapeHtml(formattedDate)}</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 28px 24px;font-size:13px;line-height:1.6;color:#64748b;">
              <p style="margin:0 0 10px;">
                If you have any questions or need further assistance regarding this ticket, please reply to this email or contact our support team.
              </p>
              <p style="margin:0;color:#0f172a;font-weight:bold;">
                Regards,<br />
                Sarkul Technology Private Limited
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:14px 28px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">
              This is an automated notification from SarKul Service Management.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
};

export const sendBrevoEmail = async ({ to, toName, subject, htmlContent }) => {
    const { apiKey, senderEmail, senderName } = getBrevoConfig();

    if (!apiKey) {
        throw new ApiError(500, "BREVO_API_KEY is not configured");
    }
    if (!senderEmail || !validator.isEmail(senderEmail)) {
        throw new ApiError(500, "BREVO_SENDER_EMAIL is missing or invalid");
    }
    if (!to || !validator.isEmail(String(to).trim())) {
        throw new ApiError(400, "Valid recipient email address is required");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(BREVO_API_URL, {
            method: "POST",
            headers: {
                accept: "application/json",
                "content-type": "application/json",
                "api-key": apiKey,
            },
            body: JSON.stringify({
                sender: {
                    name: senderName,
                    email: senderEmail.trim(),
                },
                to: [
                    {
                        email: String(to).trim(),
                        name: toName || String(to).trim(),
                    },
                ],
                subject,
                htmlContent,
            }),
            signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new ApiError(
                response.status,
                data?.message || "Failed to send email via Brevo"
            );
        }

        return data;
    } catch (error) {
        if (error.name === "AbortError") {
            throw new ApiError(504, "Brevo email request timed out");
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
};

/**
 * Sends a call-closed notification email to the customer if a valid customerEmail exists.
 * Never throws: email failures are logged and returned in the status object so call closure
 * in the database is never rolled back or blocked by email delivery issues.
 */
export const sendCallClosedNotification = async (callDoc) => {
    const recipient = callDoc?.customerEmail?.trim();
    if (!recipient || !validator.isEmail(recipient)) {
        return {
            sent: false,
            skipped: true,
            reason: "No valid customer email on this call",
        };
    }

    const { apiKey, senderEmail } = getBrevoConfig();
    if (!apiKey || !senderEmail) {
        console.warn("[Brevo] Skipping call-closed email: BREVO_API_KEY or BREVO_SENDER_EMAIL not configured");
        return {
            sent: false,
            skipped: true,
            reason: "Email service is not configured",
        };
    }

    try {
        const htmlContent = buildCallClosedTemplate({
            callId: callDoc.callId,
            customerName: callDoc.customerName,
            itemName: callDoc.itemName,
            category: callDoc.category,
            serialNumber: callDoc.serialNumber,
            itemModelNumber: callDoc.itemModelNumber,
            engineerName: resolveEngineerNames(callDoc),
            engineerRemark: callDoc.engineerRemark,
            action: callDoc.action,
            itemStatus: callDoc.itemStatus,
            closedAt: callDoc.closedAt,
        });

        const result = await sendBrevoEmail({
            to: recipient,
            toName: callDoc.customerName || recipient,
            subject: `Service Call #${callDoc.callId} Closed - Sarkul Technology`,
            htmlContent,
        });

        return {
            sent: true,
            skipped: false,
            recipient,
            messageId: result?.messageId || null,
        };
    } catch (error) {
        console.error(`[Brevo] Failed to send closure email for call ${callDoc?.callId}:`, error.message);
        return {
            sent: false,
            skipped: false,
            recipient,
            error: error.message || "Email delivery failed",
        };
    }
};
