import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

const endpoint = '**/api/support-tickets/anonymous'
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-expose-headers': 'retry-after' }

/** Answers the contact form's request without reaching the real service. Returns the bodies that were posted. */
async function mockEndpoint(page: Page, reply: (route: Route) => Promise<void>): Promise<unknown[]> {
  const posted: unknown[] = []
  await page.route(endpoint, async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    posted.push(route.request().postDataJSON())
    await reply(route)
  })
  return posted
}

async function fillForm(page: Page): Promise<void> {
  await page.getByLabel('First name').fill('Test')
  await page.getByLabel('Last name').fill('Visitor')
  await page.getByLabel('Email').fill('test.visitor@example.com')
  await page.getByLabel('Message').fill('Hello from the site tests.')
}

const pages = [
  { path: '/', heading: 'Convivial Technologies', title: /^Convivial Technologies/, nav: 'Home' },
  { path: '/trydemo', heading: 'Try a demo', title: /^Try a demo/, nav: 'Try a demo' },
  { path: '/team', heading: 'Who we are', title: /^Who we are/, nav: 'Who we are' },
]

for (const { path, heading, title, nav } of pages) {
  test(`${path} renders with its heading, current nav link and no errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    expect(new URL(page.url()).pathname).toBe(path)
    await expect(page).toHaveTitle(title)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).locator('[aria-current="page"]')).toHaveText(nav)
    await expect(page.getByRole('heading', { name: 'Contact us to learn more' })).toBeVisible()
    await expect(page.locator('footer.site-footer')).toContainText(`© ${new Date().getFullYear()} Convivial Technologies`)
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded()
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
    }
    expect(errors).toEqual([])
  })
}

test('internal links all lead to pages that exist', async ({ page, request }) => {
  const links = new Set<string>()
  for (const { path } of pages) {
    await page.goto(path)
    for (const href of await page.locator('a[href^="/"]').evaluateAll(anchors => anchors.map(a => (a as HTMLAnchorElement).pathname))) links.add(href)
  }
  expect(links.size).toBeGreaterThan(2)
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200)
})

test('an unknown address shows the not-found page', async ({ page }) => {
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
})

test('the theme toggle switches to dark mode and the choice is kept', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.goto('/team')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})

test('the mobile menu opens and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const link = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Who we are' })
  await expect(link).toBeHidden()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(link).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(link).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the video loads only after it is asked for', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('iframe')).toHaveCount(0)
  await page.getByRole('button', { name: /Play video/ }).click()
  await expect(page.locator('iframe[src*="player.vimeo.com/video/1214146223"]')).toHaveCount(1)
})

test('"Try it on Android" opens the library partners dialog', async ({ page }) => {
  await page.goto('/trydemo')
  const dialog = page.getByRole('dialog', { name: 'Collection Paradise for Libraries' })
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Try it on Android' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('currently only available to library partners')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Try it on Android' }).click()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
})

test('the contact form asks for missing details before sending', async ({ page }) => {
  const posted = await mockEndpoint(page, route => route.fulfill({ status: 500, headers: cors, json: {} }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('#contact-first-name-error')).toHaveText('Enter your first name.')
  await expect(page.locator('#contact-email-error')).toHaveText('Enter your email address.')
  await page.getByLabel('Email').fill('not-an-address')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('#contact-email-error')).toHaveText('Enter a valid email address.')
  expect(posted).toEqual([])
})

test('the contact form sends the enquiry and thanks the visitor', async ({ page }) => {
  const posted = await mockEndpoint(page, route => route.fulfill({ status: 202, headers: cors, json: { success: true, deliveryStatus: 'accepted' } }))
  await page.goto('/')
  await fillForm(page)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
  await expect(page.locator('#contact-form')).toBeHidden()
  expect(posted).toEqual([{
    subject: 'Convivial Technologies website enquiry: Test Visitor',
    description: 'Source: convivialtech.com.au contact form\nName: Test Visitor\nEmail: test.visitor@example.com\n\nMessage:\nHello from the site tests.',
    includeContactDetails: true,
    email: 'test.visitor@example.com',
  }])
})

test('the contact form keeps the details when asked to slow down', async ({ page }) => {
  await mockEndpoint(page, route => route.fulfill({ status: 429, headers: { ...cors, 'retry-after': '30' }, json: { success: false } }))
  await page.goto('/team')
  await fillForm(page)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('#contact-status')).toHaveText('Please wait before sending another message. Your details have been kept.')
  await expect(page.getByLabel('Message')).toHaveValue('Hello from the site tests.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('#contact-status')).toContainText(/Please wait \d+ seconds/)
})

test('the contact form offers the email address when sending fails', async ({ page }) => {
  await mockEndpoint(page, route => route.abort())
  await page.goto('/trydemo')
  await fillForm(page)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('#contact-status')).toContainText('We could not confirm that your message was sent.')
  await expect(page.locator('#contact-status a')).toHaveAttribute('href', 'mailto:contact@collectionparadise.com.au')
  await expect(page.getByLabel('First name')).toHaveValue('Test')
})
