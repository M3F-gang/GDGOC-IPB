import { useLayoutEffect } from 'react'

export function useOceanPage(title: string) {
  useLayoutEffect(() => {
    const previousTitle = document.title
    document.title = title
    document.documentElement.classList.add('tb-ocean-active')
    return () => {
      document.title = previousTitle
      document.documentElement.classList.remove('tb-ocean-active')
    }
  }, [title])
}
