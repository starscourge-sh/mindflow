import type { Item } from '@/lib/haligtree'
export type SpanView = 'day' | 'week' | 'month' | 'year'
export const GoalSpan = (_: { view: SpanView; goals: Item[]; onOpen: (id: string) => void; inTasks?: boolean }): React.JSX.Element => <></>
