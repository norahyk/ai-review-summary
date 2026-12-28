import type { LucideProps } from 'lucide-react'
import { resolveCategoryIcon } from './category-icon-registry'

export type DynamicIconProps = Omit<LucideProps, 'name'> & {
  name?: string | null
}

export function DynamicIcon({ name, ...props }: DynamicIconProps) {
  const { component: Icon } = resolveCategoryIcon(name)
  return <Icon {...props} />
}
