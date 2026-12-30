import { AlertTriangle, Check, X } from 'lucide-react'
import type { CustomerProjectState, MilestoneStatus } from '../types'

type StepState = 'done' | 'active' | 'warning' | 'error' | 'pending'

type StepItem = {
  id: string
  number: number
  label: string
  caption: string
  state: StepState
}

function mapMilestoneState(status: MilestoneStatus): { state: StepState; caption: string } {
  if (status === 'Disetujui') return { state: 'done', caption: 'Selesai' }
  if (status === 'Sengketa terbuka') return { state: 'error', caption: 'Sengketa' }
  if (status === 'Perlu revisi') return { state: 'warning', caption: 'Revisi' }
  if (status === 'Menunggu tinjauan') return { state: 'active', caption: 'Ditinjau' }
  if (status === 'Didanai (simulasi)') return { state: 'active', caption: 'Dikerjakan' }
  return { state: 'pending', caption: 'Belum didanai' }
}

export default function ProjectProgressStepper({ project }: { project: CustomerProjectState }) {
  const allApproved =
    project.milestones.length > 0 &&
    project.milestones.every((m) => m.status === 'Disetujui')
  const anyFundedOrBeyond = project.milestones.some(
    (m) => m.status !== 'Menunggu pendanaan',
  )

  const steps: StepItem[] = [
    {
      id: 'sepakati',
      number: 1,
      label: 'Kesepakatan',
      caption: 'Selesai',
      state: 'done',
    },
    {
      id: 'danai',
      number: 2,
      label: 'Pendanaan',
      caption: anyFundedOrBeyond ? 'Selesai' : 'Menunggu',
      state: anyFundedOrBeyond ? 'done' : 'active',
    },
    ...project.milestones.map((m, idx) => {
      const mapped = mapMilestoneState(m.status)
      return {
        id: m.id,
        number: 3 + idx,
        label: `Milestone ${idx + 1}`,
        caption: mapped.caption,
        state: mapped.state,
      }
    }),
    {
      id: 'selesai',
      number: 3 + project.milestones.length,
      label: 'Selesai',
      caption: allApproved ? 'Tuntas' : 'Belum dimulai',
      state: allApproved ? 'done' : 'pending',
    },
  ]

  let progressIndex = 0
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].state === 'done' || steps[i].state === 'active' || steps[i].state === 'warning' || steps[i].state === 'error') {
      progressIndex = i
    }
  }
  const fillPercent =
    steps.length > 1 ? Math.min(100, (progressIndex / (steps.length - 1)) * 100) : 0

  const doneCount = project.milestones.filter((m) => m.status === 'Disetujui').length
  const totalCount = project.milestones.length

  return (
    <section className="tbc-surface tbc-stepper-card min-w-0" aria-labelledby="stepper-heading">
      <div className="tbc-stepper-head">
        <div>
          <h2 id="stepper-heading">Tahapan Proyek</h2>
          <p className="tbc-stepper-sub">
            {doneCount} dari {totalCount} milestone disetujui
          </p>
        </div>
        <span className="tbc-status tbc-status-info">{project.agreementVersion}</span>
      </div>

      <div className="tbc-stepper-scroll">
        <ol className="tbc-stepper-track">
          <div className="tbc-stepper-line" aria-hidden="true">
            <div
              className="tbc-stepper-line-fill"
              style={{ width: `${fillPercent}%` }}
            />
          </div>

          {steps.map((step) => (
            <li
              key={step.id}
              className={`tbc-step tbc-step-${step.state}`}
              aria-current={step.state === 'active' ? 'step' : undefined}
            >
              <span className="tbc-step-ring">
                <span className="tbc-step-circle">
                  {step.state === 'done' ? (
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                  ) : step.state === 'error' ? (
                    <X size={16} strokeWidth={3} aria-hidden="true" />
                  ) : step.state === 'warning' ? (
                    <AlertTriangle size={15} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    step.number
                  )}
                </span>
              </span>
              <span className="tbc-step-label">{step.label}</span>
              <span className="tbc-step-caption">{step.caption}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
