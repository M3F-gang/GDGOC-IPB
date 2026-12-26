import { Check } from 'lucide-react'
import { CONSENT_ITEMS } from '@/data/onboarding-data'
import type { ConsentKey } from '@/lib/demo-preferences'

interface OnboardingStepConsentProps {
  value: Record<ConsentKey, boolean>
  onToggle: (key: ConsentKey) => void
}

export function OnboardingStepConsent({ value, onToggle }: OnboardingStepConsentProps) {
  return (
    <div>
      <h2
        id="step-consent-title"
        className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#071E3D] sm:text-[34px]"
      >
        Tiga hal penting sebelum mulai
      </h2>
      <p className="mt-2 text-[14px] text-[#4B6584]">
        Biar kamu tenang sejak awal. Cukup centang poin pertama untuk masuk ke demo.
      </p>

      <ul aria-labelledby="step-consent-title" className="mt-6 space-y-3">
        {CONSENT_ITEMS.map((item) => {
          const checked = value[item.id]
          const inputId = `consent-${item.id}`
          return (
            <li key={item.id}>
              <label
                htmlFor={inputId}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 transition-all ${
                  checked
                    ? 'border-[#0096B4] bg-white shadow-[0_0_0_4px_rgba(0,150,180,0.12)]'
                    : 'border-[#D2E6EE] bg-white/80 hover:border-[#9AD2E3] hover:bg-white'
                }`}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0096B4] peer-focus-visible:ring-offset-2 ${
                    checked
                      ? 'border-[#134074] bg-[#134074] text-white'
                      : 'border-[#9DB8C6] bg-white text-transparent'
                  }`}
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                <span className="text-[13.5px] leading-relaxed text-[#0B2545]">
                  {item.text}
                  {item.required && (
                    <span className="ml-1.5 rounded-full bg-[#FFF1ED] px-2 py-0.5 text-[10.5px] font-bold text-[#C0563B]">
                      wajib
                    </span>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
