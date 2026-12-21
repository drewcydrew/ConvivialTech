import { setupContactForm } from './contact'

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

const form = document.querySelector<HTMLFormElement>('#contact-form')
if (form) setupContactForm(form)
