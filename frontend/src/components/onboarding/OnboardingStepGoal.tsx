import { AnimatePresence, motion } from 'framer-motion'
import { RupiahInput } from '@/components/ocean/RupiahInput'
import { GOAL_OPTIONS } from '@/data/onboarding-data'
import type { DemoGoal, DemoRates, DemoRole } from '@/lib/demo-preferences'
import { OCEAN_EASE } from '@/lib/ocean-motion'

interface OnboardingStepGoalProps {
  role: DemoRole
  value: DemoGoal | null
  onChange: (goal: DemoGoal) => void
  onAdvance: () => void
  rates: DemoRates
  onRatesChange: (rates: DemoRates) => void
}

export function OnboardingStepGoal({
  role,
  value,
  onChange,
  onAdvance,
  rates,
  onRatesChange,
}: OnboardingStepGoalProps) {
  const options = GOAL_OPTIONS[role]

  return (
    <div>
      <h2
        id="step-goal-title"
        className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#071E3D] sm:text-[34px]"
      >
        Mau mulai dari mana?
      </h2>
      <p className="mt-2 text-[14px] text-[#4B6584]">
        Pilih satu titik mulai. Kamu tetap bisa menjelajah fitur lain setelah masuk.
      </p>

      <div role="radiogroup" aria-labelledby="step-goal-title" className="mt-6 grid gap-3">
        {options.map((option) => {
          const selected = option.id === value
          return (
            <div key={option.id}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(option.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && selected) {
                    event.preventDefault()
                    onAdvance()
                  }
                }}
                className={`w-full rounded-2xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-[#0096B4] bg-white shadow-[0_0_0_4px_rgba(0,150,180,0.14)]'
                    : 'border-[#D2E6EE] bg-white/80 hover:border-[#9AD2E3] hover:bg-white'
                }`}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-bold tracking-[-0.01em] text-[#0B2545]">
                    {option.title}
                  </span>
                  {option.recommended && (
                    <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
                      Direkomendasikan
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-[13px] text-[#4B6584]">{option.description}</span>
              </button>

              <AnimatePresence initial={false}>
                {selected && option.id === 'tarif' && role === 'freelancer' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: OCEAN_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 grid gap-3 rounded-2xl border border-[#D2E6EE] bg-[#F7FBFC] p-4 sm:grid-cols-2">
                      <RupiahInput
                        id="onb-rate-admin"
                        label="Dasbor Admin"
                        value={rates.dasborAdmin}
                        onChange={(next) => onRatesChange({ ...rates, dasborAdmin: next })}
                      />
                      <RupiahInput
                        id="onb-rate-pay"
                        label="Integrasi Pembayaran"
                        value={rates.pembayaranOnline}
                        onChange={(next) => onRatesChange({ ...rates, pembayaranOnline: next })}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </div>
  )
}
