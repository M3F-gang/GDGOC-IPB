import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'

export default function AuthArtwork() {
  const drawing = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const motion = gsap.matchMedia()
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.signal', { y: '+=8', opacity: 0, stagger: .08, duration: .7, ease: 'power2.out' })
      gsap.from('.verified-tick', { strokeDasharray: 70, strokeDashoffset: 70, duration: .65, delay: .4 })
      gsap.to('.typing-dot', { y: -4, duration: .45, stagger: .14, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    }, drawing)
    return () => motion.revert()
  }, [])

  return <aside className="auth-art" aria-hidden="true">
    <svg viewBox="0 0 600 730" fill="none" ref={drawing} strokeLinecap="round" strokeLinejoin="round">
      <g stroke="var(--entry-teal)" strokeWidth="1.35" opacity=".7">
        <g className="signal" transform="translate(113 67)">
          <path d="M11 0h56q11 0 11 11v34q0 11-11 11H44L27 73l-5-17H11Q0 56 0 45V11Q0 0 11 0Z"/>
          <path d="M39 26v12m0-20v2" strokeWidth="2.3"/>
        </g>
        <g className="signal" transform="translate(256 57)">
          <path d="M10 28a30 30 0 0 1 60 0v12q0 16-17 16h-6"/>
          <rect x="7" y="23" width="10" height="23" rx="4"/><rect x="63" y="23" width="10" height="23" rx="4"/>
          <path d="M7 25q-14 10 0 19m66-19q14 10 0 19"/><rect x="38" y="53" width="12" height="6" rx="3"/>
        </g>
        <g className="signal" transform="translate(463 94)">
          <path d="M53 44C68 25 54 2 31 2 14 2 2 13 2 27S16 52 36 51l16 7Z"/>
          {[18,30,42].map(x => <circle className="typing-dot" key={x} cx={x} cy="28" r="3.6"/>)}
        </g>
        <g transform="translate(109 218)">
          <circle r="36"/><ellipse rx="16" ry="36"/>
          <path d="M-36 0h72M0-36v72M-28-22q28 16 56 0M-28 22q28-16 56 0"/>
          <circle cx="23" cy="18" r="18" fill="var(--art-bg)"/>
          <path d="M13 14q0-6 5-5 6 2 0 9l-6 7h10m10-5h-9l8-11v16"/>
        </g>
        <g className="signal" transform="translate(221 158)">
          <rect width="50" height="72" rx="5"/>
          <path d="M1 7h48M1 62h48m-27 5h6M9 59v-7q0-7 11-9l5 6 6-6q10 2 10 9v7M19 43v-6m12 6v-6"/>
          <path d="M13 29q0-17 13-16t11 16l-3-3q-6-1-11-7-2 6-8 8 3 14 10 14t10-14M16 46l9 9 9-9"/>
        </g>
        <g transform="translate(338 159)">
          <rect width="70" height="44" rx="4"/>
          <path d="M5 43V5h60v38m-70 1h80l4 7H-9l4-7Z"/>
          <path d="M27 14q-5 3 5 13t14 4l-6-6-4 3-6-6 3-3-5-6Z"/>
        </g>
        <path d="M433 254h22l13-5h12q5 2 0 6l-14 5 13 2 19-10q7-3 6 4l-21 16q-3 3-12 2l-17-3h-21ZM454 254v17"/>
        <g className="signal" transform="translate(111 294)">
          <rect width="70" height="51" rx="2"/><path d="m1 2 30 30q4 4 8 0L69 2"/>
        </g>
        <g strokeWidth="1.1">
          <path d="M208 87h10m18-23h14m103 18h13m76-18h14M202 131h12m-2 11h10m40-12h11m44-4h21m-35 12h9m119-6h14M194 164h15m-46 27h16m18 12h7m-39 29h14m11 8h17m66-53h17m20-18h12m-51 57h9m9-18h8m14 0h13m98-56h10m-6 35h10m-8 11h6m50 0h14m21-18h9m-20 31h8m-9 43h7M95 280h16m11-8h14m13-5h11m11 17h17m-8 9h9m11 30h17m-17 13h7m215-53h8m-33-33h14m-29 18h6m-151-12h15m-36 34h11"/>
          {[[213,108],[310,151],[365,64],[450,90],[164,159],[170,204],[415,128],[474,169],[501,234],[271,247],[214,266],[152,282],[388,244],[356,133],[520,283],[231,115],[435,223],[110,302],[199,354],[392,81]].map(([x,y],i)=>
            <path key={i} d={`M${x-3.5} ${y-3.5}l7 7m-7 0 7-7`}/>)}
          {[[209,119],[195,143],[228,123],[359,111],[387,57],[437,69],[424,171],[449,136],[373,144],[469,218],[525,231],[264,141],[313,157],[197,235],[169,189],[284,198],[198,268],[138,280],[486,294],[429,242],[101,270],[359,235],[303,247],[224,308],[420,258],[188,302],[260,244],[234,276],[512,203],[246,248],[330,179],[396,117],[224,241],[154,249],[192,179],[285,118]].map(([x,y],i)=>
            <circle key={i} cx={x} cy={y} r={i%3===0?4.6:2.6}/>)}
        </g>
      </g>

      <path fill="#eaf5f9" d="M171 394q3-19 23-19h280q27 0 23 29l-31 174q-3 24-25 24H159q-25 0-22-26Z"/>
      <path fill="#eaf5f9" d="M275 590h97l27 48h27q10 0 10 9H228q1-9 11-9h29Z"/>
      <path fill="var(--entry-navy)" d="M162 385q3-19 22-19h281q28 0 23 27l-32 181q-3 18-23 18H155q-23 0-19-23Z"/>
      <path d="M448 442q9-13 18 0t18 0 18 0 18 0 18 0" stroke="white" strokeWidth="1.8"/>
      <path fill="#04122a" d="M254 356q-28-9-9-44c14-25 29-45 49-55 17-8 31-4 40 13 7 15 25 11 43 23 17 12 14 45-4 62-13 13-21 18-24 33l-111 22c-19-15-4-28 16-54Z"/>
      <path fill="#fff" d="M285 333h30l-1 39 33 5c-10 33-46 47-80 18l-5-15 23-6Z"/>
      <path fill="#bae6fd" d="M285 347q13 14 26-8-8 24-26 28Z"/>
      <path fill="#fff" d="M267 318q14-36 34-33 1 14 10 22l5 3-4 24q-9 22-21 20c-14-2-24-20-24-36Z"/>
      <path d="M299 283q22 1 17 34-1 16-16 20" stroke="var(--entry-focus)" strokeWidth="3.5"/>
      <ellipse cx="316" cy="315" rx="6" ry="12" fill="var(--entry-aqua)"/><ellipse cx="318" cy="314" rx="4" ry="9" fill="var(--entry-primary)"/>
      <ellipse cx="298" cy="337" rx="4.7" ry="3" fill="var(--entry-teal)"/>
      <path fill="var(--entry-teal)" d="M263 377q24 23 45 14 11-4 26-18c57-4 89 20 93 71 6 51 1 111-7 148h-44l-10-115c-14 32-10 83-7 115H229l9-109-21 19-34-20 12-67q11-25 68-38Z"/>
      <path fill="#fff" fillRule="evenodd" d="M220 491q-12 80-38 65c-22-11-14-66-10-106l4-36 2-24-9-30q-1-9 5-4l10 22-2-37q2-10 6 0l5 33 13-39q6-9 7 0l-10 43 12-8q13-7 21 11 6 14-13 24l-19 15 5 61Z
          M211 385q-5 14 6 14 15-2 10-14-7-14-16 0Z"/>
      <path d="M175 448h7m15-61q7-9 16-10" stroke="var(--art-bg)" strokeWidth="1.5"/>
      <g stroke="white" strokeWidth="1.8">
        <path d="M146 435h-32a42 42 0 0 1 0-84h55" opacity=".68"/>
        <circle cx="115" cy="393" r="33" fill="white"/>
        <path className="verified-tick" d="m99 393 12 13 22-26" stroke="var(--entry-teal)" strokeWidth="2.2"/>
        <path d="M87 527q7-12 15 0t15 0 15 0 15 0 15 0M369 622q8-12 16 0t16 0 16 0M84 651h381" />
        <circle cx="438" cy="335" r="8"/><circle cx="465" cy="335" r="7"/><circle cx="492" cy="335" r="7"/>
        <path d="M448 348a16 16 0 1 1-10-29" opacity=".8"/>
      </g>
    </svg>
  </aside>
}
