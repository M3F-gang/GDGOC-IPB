import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function animateHome(root: HTMLElement) {
  const media = gsap.matchMedia(root)

  media.add('(prefers-reduced-motion: no-preference)', () => {
    const heroTimeline = gsap.timeline({ defaults: { ease: 'power3.out' } })
    heroTimeline
      .from('[data-hero-stagger]', {
        y: 20,
        opacity: 0,
        stagger: 0.08,
        duration: 0.55,
      })
      .from(
        '[data-hero-card]',
        {
          y: 18,
          scale: 0.98,
          opacity: 0,
          duration: 0.55,
        },
        0.14,
      )

    // Scroll-driven oceanic wave parallax (stops when idle; zero infinite loop)
    root.querySelectorAll<SVGPathElement>('.tb-wave-back').forEach((wave) => {
      gsap.to(wave, {
        x: 24,
        ease: 'none',
        scrollTrigger: {
          trigger: wave.closest('div') ?? wave,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.8,
        },
      })
    })

    root.querySelectorAll<SVGPathElement>('.tb-wave-front').forEach((wave) => {
      gsap.to(wave, {
        x: -18,
        ease: 'none',
        scrollTrigger: {
          trigger: wave.closest('div') ?? wave,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.8,
        },
      })
    })

    // Section reveal on scroll
    root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((section) => {
      gsap.from(section, {
        y: 22,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 88%',
          once: true,
        },
      })
    })

    // Subtle mouse tilt on hero interactive analyzer card
    const events = new AbortController()
    const options = { signal: events.signal }
    const card = root.querySelector<HTMLElement>('[data-hero-card]')
    if (card) {
      gsap.set(card, { transformPerspective: 1100 })
      const tiltX = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power2.out' })
      const tiltY = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power2.out' })

      card.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerType !== 'mouse') return
          const rect = card.getBoundingClientRect()
          tiltX((0.5 - (event.clientY - rect.top) / rect.height) * 5)
          tiltY(((event.clientX - rect.left) / rect.width - 0.5) * 6)
        },
        options,
      )
      card.addEventListener(
        'pointerleave',
        () => {
          tiltX(0)
          tiltY(0)
        },
        options,
      )
    }

    // Smooth FAQ details answer reveal
    root.querySelectorAll<HTMLDetailsElement>('[data-faq-item]').forEach((item) => {
      item.addEventListener(
        'toggle',
        () => {
          if (!item.open) return
          const body = item.querySelector<HTMLElement>('[data-faq-body]')
          if (body) {
            gsap.fromTo(
              body,
              { opacity: 0, y: -6 },
              { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', overwrite: true },
            )
          }
        },
        options,
      )
    })

    return () => events.abort()
  })

  return () => media.revert()
}

export function animateLanding(root: HTMLElement) {
  return animateHome(root)
}
