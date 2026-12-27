import { getFrontendInternalUrl, getWebhookSecret } from "./config"

export interface RevalidateResult {
  ok: boolean
  status?: number
  message: string
}

export async function triggerFrontendRevalidate(
  reason: string
): Promise<RevalidateResult> {
  const secret = getWebhookSecret()
  if (!secret) {
    return {
      ok: false,
      message: "Brak skonfigurowanego sekretu STRAPI_WEBHOOK_SECRET.",
    }
  }

  try {
    const res = await fetch(`${getFrontendInternalUrl()}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ event: "panel.mutation", model: reason }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) {
      console.warn(
        `Panel revalidate returned ${res.status} for ${reason}`
      )
      return {
        ok: false,
        status: res.status,
        message: `Strona zwróciła kod HTTP ${res.status} podczas odświeżania pamięci podręcznej.`,
      }
    }
    return {
      ok: true,
      status: res.status,
      message: "Pamięć podręczna strony szkoły została odświeżona.",
    }
  } catch (err) {
    console.warn(`Panel revalidate failed for ${reason}:`, err)
    return {
      ok: false,
      message: "Nie udało się połączyć z serwerem strony szkoły.",
    }
  }
}
