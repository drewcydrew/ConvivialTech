// The contact form posts to the same anonymous endpoint as the "Request a demo" form on collectionparadise.com.au,
// which delivers to Teams. Override the address at build time with VITE_CONTACT_API_URL.
const defaultEndpoint = 'https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous'
const contactEmail = 'contact@collectionparadise.com.au'
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type State = 'pending' | 'error' | 'unknown' | 'limited'

function endpointUrl(): string {
  const configured = import.meta.env.VITE_CONTACT_API_URL
  if (typeof configured !== 'string' || !configured.trim()) return defaultEndpoint
  try {
    const url = new URL(configured.trim())
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.href : defaultEndpoint
  } catch {
    return defaultEndpoint
  }
}

export function setupContactForm(form: HTMLFormElement): void {
  const endpoint = endpointUrl()
  const status = form.querySelector<HTMLElement>('#contact-status')!
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
  const thanks = document.querySelector<HTMLElement>('#contact-thanks')
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement
  const firstName = input('firstName')
  const lastName = input('lastName')
  const email = input('email')
  const message = input('message')
  const trap = input('website')
  const controls = [firstName, lastName, email, message, submit]
  let pending = false
  let cooldownUntil = 0

  function report(text: string, state: State, withEmailLink = false): void {
    status.textContent = text
    status.dataset.state = state
    if (withEmailLink) {
      const link = document.createElement('a')
      link.href = `mailto:${contactEmail}`
      link.textContent = contactEmail
      status.append(' ', link, '.')
    }
  }

  function setError(field: HTMLInputElement | HTMLTextAreaElement, text: string): boolean {
    const error = document.getElementById(`${field.id}-error`)
    if (error) error.textContent = text
    if (text) field.setAttribute('aria-invalid', 'true')
    else field.removeAttribute('aria-invalid')
    return !text
  }

  function validate(): boolean {
    const checks: [HTMLInputElement | HTMLTextAreaElement, string][] = [
      [firstName, firstName.value.trim() ? '' : 'Enter your first name.'],
      [lastName, lastName.value.trim() ? '' : 'Enter your last name.'],
      [email, !email.value.trim() ? 'Enter your email address.' : emailPattern.test(email.value.trim()) ? '' : 'Enter a valid email address.'],
    ]
    let firstInvalid: HTMLElement | undefined
    for (const [field, text] of checks) {
      if (!setError(field, text)) firstInvalid ??= field
    }
    firstInvalid?.focus()
    return !firstInvalid
  }

  for (const field of [firstName, lastName, email]) {
    field.addEventListener('input', () => { if (field.hasAttribute('aria-invalid')) setError(field, '') })
  }

  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (pending) return
    if (trap.value) return // Filled only by automated form fillers.
    if (!validate()) return
    const wait = Math.ceil((cooldownUntil - Date.now()) / 1000)
    if (wait > 0) {
      report(`Please wait ${wait} seconds before sending another message.`, 'limited')
      return
    }

    const name = `${firstName.value.trim()} ${lastName.value.trim()}`
    const address = email.value.trim()
    const text = message.value.trim()
    const subject = `Convivial Technologies website enquiry: ${name}`.slice(0, 160)
    const description = [
      'Source: convivialtech.com.au contact form',
      `Name: ${name}`,
      `Email: ${address}`,
      ...(text ? ['', 'Message:', text] : []),
    ].join('\n')

    pending = true
    controls.forEach(control => { control.disabled = true })
    form.setAttribute('aria-busy', 'true')
    report('Sending your message...', 'pending')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 45000)
    const uncertain = () => report('We could not confirm that your message was sent. Please try again, or email', 'unknown', true)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, description, includeContactDetails: true, email: address }),
        signal: controller.signal,
      })
      const data: unknown = await response.json().catch(() => null)
      const result = data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : undefined
      if (response.status === 202 && result?.success === true && result.deliveryStatus === 'accepted') {
        cooldownUntil = Date.now() + 60000
        form.hidden = true
        if (thanks) {
          thanks.hidden = false
          thanks.focus()
        }
      } else if (response.status === 429) {
        const retry = result?.retryAfter ?? response.headers.get('Retry-After')
        const seconds = typeof retry === 'number' || typeof retry === 'string' ? Number(retry) : NaN
        cooldownUntil = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 86400) : 60) * 1000
        report('Please wait before sending another message. Your details have been kept.', 'limited')
      } else if (result?.deliveryStatus === 'unknown' || response.ok || !result) {
        uncertain()
      } else {
        report('Your message could not be sent. Please try again later, or email', 'error', true)
      }
    } catch {
      uncertain()
    } finally {
      clearTimeout(timeout)
      pending = false
      controls.forEach(control => { control.disabled = false })
      form.removeAttribute('aria-busy')
    }
  })
}
