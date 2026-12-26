interface RupiahInputProps {
  id: string
  label: string
  value: number
  onChange: (next: number) => void
}

const MAX_RATE = 99_999_999

export function RupiahInput({ id, label, value, onChange }: RupiahInputProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="text-[12px] font-semibold text-[#4B6584]">{label}</span>
      <span className="mt-1 flex items-center rounded-xl border border-[#C6DCE6] bg-white px-3 focus-within:border-[#0096B4] focus-within:ring-2 focus-within:ring-[#0096B4]/25">
        <span className="tb-mono text-[13px] text-[#4B6584]">Rp</span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value.toLocaleString('id-ID')}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '')
            onChange(Math.min(Number(digits || '0'), MAX_RATE))
          }}
          className="tb-mono min-h-[42px] w-full bg-transparent px-2 text-[14px] font-semibold text-[#0B2545] outline-none"
        />
      </span>
    </label>
  )
}
