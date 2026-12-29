import { useEffect } from 'react'

export function createScrollLockManager(apply: () => void, release: () => void) {
  let count = 0
  return {
    acquire() {
      count += 1
      if (count === 1) apply()
      let released = false
      return () => {
        if (released) return
        released = true
        count = Math.max(0, count - 1)
        if (count === 0) release()
      }
    },
    get count() { return count },
  }
}

let restoreScrollLock: (() => void) | null = null

function applyDocumentScrollLock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const { documentElement, body } = document
  const scrollX = window.scrollX
  const scrollY = window.scrollY
  const scrollbarWidth = Math.max(0, window.innerWidth - documentElement.clientWidth)
  const previous = {
    htmlOverflow: documentElement.style.overflow,
    bodyOverflow: body.style.overflow,
    bodyPaddingRight: body.style.paddingRight,
  }
  const computedPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
  documentElement.classList.add('modal-scroll-locked')
  body.classList.add('modal-scroll-locked')
  documentElement.style.overflow = 'hidden'
  body.style.overflow = 'hidden'
  if (scrollbarWidth > 0) body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`
  restoreScrollLock = () => {
    documentElement.classList.remove('modal-scroll-locked')
    body.classList.remove('modal-scroll-locked')
    documentElement.style.overflow = previous.htmlOverflow
    body.style.overflow = previous.bodyOverflow
    body.style.paddingRight = previous.bodyPaddingRight
    window.scrollTo(scrollX, scrollY)
    restoreScrollLock = null
  }
}

const documentScrollLock = createScrollLockManager(
  applyDocumentScrollLock,
  () => restoreScrollLock?.(),
)

export function useModalScrollLock(enabled = true) {
  useEffect(() => (enabled ? documentScrollLock.acquire() : undefined), [enabled])
}
