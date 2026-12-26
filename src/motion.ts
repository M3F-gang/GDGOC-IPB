import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function animateLanding(root: HTMLElement) {
  const media = gsap.matchMedia(root)
  media.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.copy h1 span, .copy p', { y: 20, opacity: .65, stagger: .055, duration: .55 })
      .from('.offer', { scale: .96, opacity: .7, duration: .5 }, .1)
      .from('.row, .total', { x: 14, opacity: .55, stagger: .07, duration: .4 }, .3)

    root.querySelectorAll('.stats, .cards').forEach(group => {
      gsap.from(group.children, {
        scrollTrigger: { trigger: group, start: 'top 93%', once: true },
        y: 24, opacity: 0, stagger: .08, duration: .55, ease: 'power3.out',
      })
    })

    const events = new AbortController()
    const options = { signal: events.signal }
    const card = root.querySelector<HTMLElement>('.offer')!
    gsap.set(card, { transformPerspective: 1000 })
    const tiltX = gsap.quickTo(card, 'rotationX', { duration: .45 })
    const tiltY = gsap.quickTo(card, 'rotationY', { duration: .45 })
    card.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return
      const rect = card.getBoundingClientRect()
      tiltX((.5 - (event.clientY - rect.top) / rect.height) * 7)
      tiltY(((event.clientX - rect.left) / rect.width - .5) * 8)
    }, options)
    card.addEventListener('pointerleave', () => { tiltX(0); tiltY(0) }, options)

    root.querySelectorAll('.badge').forEach(icon => {

      const tween = gsap.to(icon, {
        paused: true, duration: .35, ease: 'back.out(2)',
        rotation: -8, scale: 1.12,
      })
      const parent = icon.parentElement!
      parent.addEventListener('pointerenter', () => tween.play(), options)
      parent.addEventListener('pointerleave', () => tween.reverse(), options)
    })
    root.querySelectorAll('details').forEach(item => {
      item.addEventListener('toggle', () => {
        if (item.open) gsap.fromTo(item.querySelector('p'), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .28, overwrite: true })
      }, options)
    })
    return () => events.abort()
  })
  return () => media.revert()
}


