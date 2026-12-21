import { setupContactForm } from './contact'

const themeKey = 'convivial-theme'
const root = document.documentElement

// Light and dark mode. The first paint is set by the inline script in src/partials/head.html.
const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle')
function applyTheme(theme: string | undefined): void {
  const dark = theme === 'dark'
  root.dataset.theme = dark ? 'dark' : 'light'
  if (!themeToggle) return
  themeToggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
  themeToggle.setAttribute('aria-label', themeToggle.title)
}
applyTheme(root.dataset.theme)
themeToggle?.addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  try { localStorage.setItem(themeKey, theme) } catch { /* private browsing: the choice lasts for this page only */ }
  applyTheme(theme)
})

// Mobile navigation menu.
const header = document.querySelector<HTMLElement>('.site-header')
const menuToggle = document.querySelector<HTMLButtonElement>('#menu-toggle')
function setMenu(open: boolean): void {
  if (!header || !menuToggle) return
  header.classList.toggle('nav-open', open)
  menuToggle.setAttribute('aria-expanded', String(open))
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
}
menuToggle?.addEventListener('click', () => setMenu(!header?.classList.contains('nav-open')))
header?.querySelector('.header-nav')?.addEventListener('click', event => {
  if ((event.target as Element).closest('a')) setMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header?.classList.contains('nav-open')) {
    setMenu(false)
    menuToggle?.focus()
  }
})

// "Contact us" in the header points at the home page's form; use this page's own form when it has one.
const contactSection = document.querySelector<HTMLElement>('#contact')
if (contactSection) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-contact-link]')) link.href = '#contact'
}

// Dialogs: a button with data-dialog-open="<id>" opens that <dialog>; data-dialog-close or a click outside closes it.
for (const opener of document.querySelectorAll<HTMLElement>('[data-dialog-open]')) {
  const dialog = document.getElementById(opener.dataset.dialogOpen ?? '')
  if (!(dialog instanceof HTMLDialogElement)) continue
  opener.addEventListener('click', () => dialog.showModal())
  dialog.addEventListener('click', event => {
    const target = event.target as Element
    if (target === dialog || target.closest('[data-dialog-close]') || target.closest('a[href^="#"]')) dialog.close()
  })
}

// The video player loads only when asked for, so the page does not fetch Vimeo up front.
for (const facade of document.querySelectorAll<HTMLButtonElement>('.video-facade')) {
  facade.addEventListener('click', () => {
    const src = facade.dataset.videoSrc
    if (!src) return
    const frame = document.createElement('div')
    frame.className = 'video-frame'
    const player = document.createElement('iframe')
    player.src = src
    player.title = facade.dataset.videoTitle ?? 'Video'
    player.allow = 'autoplay; fullscreen; picture-in-picture'
    player.allowFullscreen = true
    player.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.append(player)
    facade.replaceWith(frame)
    player.focus()
  })
}

const form = document.querySelector<HTMLFormElement>('#contact-form')
if (form) setupContactForm(form)
