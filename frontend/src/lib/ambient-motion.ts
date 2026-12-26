import { createContext, useContext } from 'react'

export interface AmbientMotionState {
  paused: boolean
  toggle: () => void
}

export const AmbientMotionContext = createContext<AmbientMotionState>({
  paused: false,
  toggle: () => undefined,
})

export function useAmbientMotion(): AmbientMotionState {
  return useContext(AmbientMotionContext)
}

export function useAmbientPaused(): boolean {
  return useContext(AmbientMotionContext).paused
}
