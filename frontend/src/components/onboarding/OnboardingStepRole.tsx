import { Briefcase, Laptop } from 'lucide-react'
import { ROLE_OPTIONS } from '@/data/onboarding-data'
import type { DemoRole } from '@/lib/demo-preferences'

interface OnboardingStepRoleProps {
  value: DemoRole | null
  onChange: (role: DemoRole) => void
  onAdvance: () => void
}

export function OnboardingStepRole({ value, onChange, onAdvance }: OnboardingStepRoleProps) {
  return (
    <div>
      <h2
        id="step-role-title"
        className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#071E3D] sm:text-[34px]"
      >
        Kamu ingin mencoba sebagai siapa?
      </h2>
      <p className="mt-2 text-[14px] text-[#4B6584]">
        Tampilan demo menyesuaikan peranmu. Tekan <kbd className="tb-mono rounded border border-[#C6DCE6] bg-white px-1.5 py-0.5 text-[11px]">Enter</kbd> untuk lanjut.
      </p>

      <div role="radiogroup" aria-labelledby="step-role-title" className="mt-6 grid gap-3">
        {ROLE_OPTIONS.map((option) => {
          const selected = option.id === value
          const Icon = option.id === 'freelancer' ? Laptop : Briefcase
          return (
            <button
              key={option.id}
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
              className={`flex items-start gap-4 rounded-3xl border p-5 text-left transition-all ${
                selected
                  ? 'border-[#0096B4] bg-white shadow-[0_0_0_4px_rgba(0,150,180,0.14)]'
                  : 'border-[#D2E6EE] bg-white/80 hover:border-[#9AD2E3] hover:bg-white'
              }`}
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-2xl transition-colors ${
                  selected ? 'bg-[#134074] text-white' : 'bg-[#E0F2F7] text-[#006B82]'
                }`}
              >
                <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[17px] font-bold tracking-[-0.02em] text-[#0B2545]">
                  {option.title}
                </span>
                <span className="mt-0.5 block text-[13px] text-[#4B6584]">{option.subtitle}</span>
                <span className="mt-2 block text-[13px] font-medium text-[#0B2545]">
                  {option.benefit}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
