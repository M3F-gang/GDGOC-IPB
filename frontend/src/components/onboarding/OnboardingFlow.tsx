import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, type Variants } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { TrustBridgeLogo } from '@/components/brand/TrustBridgeLogo'
import { OnboardingPreviewStage } from '@/components/onboarding/OnboardingPreviewStage'
import { OnboardingStepConsent } from '@/components/onboarding/OnboardingStepConsent'
import { OnboardingStepGoal } from '@/components/onboarding/OnboardingStepGoal'
import { OnboardingStepRole } from '@/components/onboarding/OnboardingStepRole'
import { AmbientMotionProvider, AmbientMotionToggle } from '@/components/ocean/AmbientMotionProvider'
import { GOAL_OPTIONS, STEP_META, resolveWorkspaceRoute } from '@/data/onboarding-data'
import {
  DEFAULT_RATES,
  isDemoRole,
  readDemoPreferences,
  saveDemoPreferences,
  type ConsentKey,
  type DemoGoal,
  type DemoRates,
  type DemoRole,
} from '@/lib/demo-preferences'
import { OCEAN_EASE } from '@/lib/ocean-motion'
import { useOceanPage } from '@/lib/use-ocean-page'
import '@/styles/ocean.css'

interface InitialFlow {
  role: DemoRole | null
  goal: DemoGoal | null
  step: number
  consent: Record<ConsentKey, boolean>
  rates: DemoRates
}

function buildInitial(params: URLSearchParams): InitialFlow {
  const saved = readDemoPreferences()
  const param = params.get('role')
  const paramRole = isDemoRole(param) ? param : null
  const role = paramRole ?? saved?.role ?? null
  const savedGoal = saved?.goal ?? null
  const goal: DemoGoal | null = role
    ? savedGoal && GOAL_OPTIONS[role].some((item) => item.id === savedGoal)
      ? savedGoal
      : 'samudra'
    : null

  return {
    role,
    goal,
    step: paramRole ? 1 : 0,
    consent: saved?.consent ?? { pantau: false, samar: false, simulasi: false },
    rates: saved?.rates ?? DEFAULT_RATES,
  }
}

const stepVariants: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 28 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.35, ease: OCEAN_EASE } },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -28,
    transition: { duration: 0.2, ease: OCEAN_EASE },
  }),
}

export function OnboardingFlow() {
  useOceanPage('Onboarding | TrustBridge')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [initial] = useState(() => buildInitial(searchParams))

  const [step, setStep] = useState(initial.step)
  const [direction, setDirection] = useState(1)
  const [role, setRole] = useState<DemoRole | null>(initial.role)
  const [goal, setGoal] = useState<DemoGoal | null>(initial.goal)
  const [consent, setConsent] = useState(initial.consent)
  const [rates, setRates] = useState(initial.rates)
  const [diving, setDiving] = useState(false)

  const workspaceRoute = resolveWorkspaceRoute(role)
  const canNext = step === 0 ? role !== null : step === 1 ? goal !== null : consent.pantau
  const lastStep = step === STEP_META.length - 1

  useEffect(() => {
    if (!diving) return
    const timer = window.setTimeout(() => navigate(workspaceRoute), 650)
    return () => window.clearTimeout(timer)
  }, [diving, navigate, workspaceRoute])

  function handleRoleChange(next: DemoRole) {
    setRole(next)
    setGoal((prev) => (prev && GOAL_OPTIONS[next].some((item) => item.id === prev) ? prev : 'samudra'))
  }

  function goNext() {
    if (!canNext || diving) return
    if (!lastStep) {
      setDirection(1)
      setStep((prev) => prev + 1)
      return
    }
    saveDemoPreferences({ role, goal, consent, rates, completedAt: new Date().toISOString() })
    setDiving(true)
  }

  function goBack() {
    if (step === 0 || diving) return
    setDirection(-1)
    setStep((prev) => prev - 1)
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLElement) {
        const isCheckbox = target instanceof HTMLInputElement && target.type === 'checkbox'
        if (!isCheckbox && ['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      }
      goNext()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  const progress = ((step + 1) / STEP_META.length) * 100

  return (
    <MotionConfig reducedMotion="user">
      <AmbientMotionProvider className="tb-ocean">
        <div className="grid min-h-svh lg:h-svh lg:grid-cols-[42%_58%] lg:overflow-hidden">
          <OnboardingPreviewStage step={step} role={role} goal={goal} rates={rates} />

          <div className="tb-on-dark flex items-center justify-between bg-[#071E3D] px-4 py-3 text-white lg:hidden">
            <TrustBridgeLogo tone="light" size={32} />
            <span className="tb-mono text-[12px] font-semibold text-[#7DD3E8]">
              {STEP_META[step]?.code} {STEP_META[step]?.label}
            </span>
          </div>

          <div className="flex min-h-0 flex-col bg-[#F0F7FA]">
            <header className="flex items-center gap-4 px-5 py-4 sm:px-8">
              <Link
                to="/"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#4B6584] transition-colors hover:text-[#0B2545]"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                Beranda
              </Link>

              <div
                role="progressbar"
                aria-label="Progres onboarding"
                aria-valuemin={1}
                aria-valuemax={STEP_META.length}
                aria-valuenow={step + 1}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#DCECF2]"
              >
                <motion.div
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5, ease: OCEAN_EASE }}
                  className="tb-flow h-full rounded-full"
                />
              </div>

              <Link
                to={workspaceRoute}
                className="inline-flex min-h-[40px] shrink-0 items-center text-[13px] font-semibold text-[#134074] underline decoration-[#134074]/30 underline-offset-4 transition-colors hover:text-[#0B2545]"
              >
                Lewati ke Demo
              </Link>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-10 lg:px-14">
              <div className="mx-auto flex min-h-full max-w-[560px] flex-col justify-center">
                <p className="tb-mono mb-3 text-[12px] font-bold tracking-wider text-[#006B82] uppercase">
                  Langkah {step + 1} dari {STEP_META.length}
                </p>
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={step}
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    {step === 0 && (
                      <OnboardingStepRole value={role} onChange={handleRoleChange} onAdvance={goNext} />
                    )}
                    {step === 1 && role && (
                      <OnboardingStepGoal
                        role={role}
                        value={goal}
                        onChange={setGoal}
                        onAdvance={goNext}
                        rates={rates}
                        onRatesChange={setRates}
                      />
                    )}
                    {step === 2 && (
                      <OnboardingStepConsent
                        value={consent}
                        onToggle={(key) => setConsent((prev) => ({ ...prev, [key]: !prev[key] }))}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D2E6EE] bg-white px-5 py-4 sm:px-8">
              <button
                type="button"
                onClick={goBack}
                disabled={step === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C6DCE6] bg-white px-4 py-2 text-[13px] font-semibold text-[#0B2545] transition-colors hover:bg-[#E0F2F7] disabled:opacity-40"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                Kembali
              </button>

              <div className="hidden sm:block">
                <AmbientMotionToggle />
              </div>

              <button
                type="button"
                onClick={goNext}
                disabled={!canNext || diving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#134074] px-5 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#1D4E89] disabled:opacity-45"
              >
                {lastStep ? 'Masuk ke Workspace' : 'Lanjut'}
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </footer>
          </div>
        </div>

        <AnimatePresence>
          {diving && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ y: '100%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.55, ease: OCEAN_EASE }}
              className="fixed inset-0 z-[90]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 1440 80"
                preserveAspectRatio="none"
                className="absolute -top-[79px] left-0 h-20 w-full"
              >
                <path d="M0 80 V40 C240 0 480 80 720 40 S1200 0 1440 40 V80 Z" fill="#071E3D" />
              </svg>
              <div className="absolute inset-0 grid place-items-center bg-[#071E3D]">
                <motion.div
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 0.65, ease: OCEAN_EASE }}
                  className="flex flex-col items-center gap-3"
                >
                  <TrustBridgeLogo tone="light" size={56} showWordmark={false} />
                  <p className="text-[13px] font-semibold text-[#CBE1F2]">Menyelam ke workspace...</p>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </AmbientMotionProvider>
    </MotionConfig>
  )
}
