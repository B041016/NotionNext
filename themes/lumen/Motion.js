import { useEffect, useRef, useState } from 'react'

const REVEAL = '[data-lumen-reveal]'

export function usePageMotion(enabled, router, routeKey) {
  const page = useRef(null)
  const [navigating, setNavigating] = useState(false)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    const start = (_url, { shallow } = {}) => {
      if (!shallow) setNavigating(true)
    }
    const finish = (_url, { shallow } = {}) => {
      if (!shallow) setEntered(true)
      setNavigating(false)
    }
    const cancel = () => setNavigating(false)
    router.events.on('routeChangeStart', start)
    router.events.on('routeChangeComplete', finish)
    router.events.on('routeChangeError', cancel)
    return () => {
      router.events.off('routeChangeStart', start)
      router.events.off('routeChangeComplete', finish)
      router.events.off('routeChangeError', cancel)
    }
  }, [router.events])

  useEffect(() => {
    const root = page.current
    if (!enabled || !root || !('IntersectionObserver' in window)) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const observed = new Set()

    function reveal(node, animate) {
      observer.unobserve(node)
      observed.delete(node)
      node.dataset.lumenState = animate ? 'revealed' : 'visible'
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting && observed.has(target)) reveal(target, true)
      })
    }, { rootMargin: '0px 0px -4% 0px' })

    function observe(node) {
      if (reduced.matches || node.dataset.lumenState) return
      if (node.getBoundingClientRect().top < window.innerHeight * .96) {
        node.dataset.lumenState = 'visible'
        return
      }
      node.dataset.lumenState = 'waiting'
      observed.add(node)
      observer.observe(node)
    }

    function scan(node) {
      if (node.nodeType !== Node.ELEMENT_NODE) return
      if (node.matches(REVEAL)) observe(node)
      node.querySelectorAll(REVEAL).forEach(observe)
    }

    const mutations = new MutationObserver(records => {
      observed.forEach(node => {
        if (!root.contains(node)) reveal(node, false)
      })
      records.forEach(record => record.addedNodes.forEach(scan))
    })
    const focus = event => {
      let node = event.target.closest(REVEAL)
      while (node && root.contains(node)) {
        if (observed.has(node)) reveal(node, false)
        node = node.parentElement?.closest(REVEAL)
      }
    }
    const changeMotion = () => {
      if (reduced.matches) observed.forEach(node => reveal(node, false))
      else scan(root)
    }
    root.addEventListener('focusin', focus)
    reduced.addEventListener('change', changeMotion)
    scan(root)
    mutations.observe(root, { childList: true, subtree: true })
    return () => {
      root.removeEventListener('focusin', focus)
      reduced.removeEventListener('change', changeMotion)
      mutations.disconnect()
      observer.disconnect()
      observed.forEach(node => delete node.dataset.lumenState)
    }
  }, [enabled, routeKey])

  return { page, entered, navigating }
}
