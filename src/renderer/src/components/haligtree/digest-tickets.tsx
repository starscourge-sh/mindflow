import { issueOf } from '@/lib/share-card'
import { Cassette } from './cassette'
import './files-records.css'
import './digest-tickets.css'

/**
 * A digest as a row's mark (Home's tiles of digests opened lately): a week's stamp, a month's ticket, a
 * year's cassette, so the three read apart at a glance (the 18 Dec board, "Home keeps the ticket"). No picture: a tile
 * has no room to show one truly.
 */
export function TicketChip({ period, from }: { period: 'week' | 'month' | 'year'; from: string }): React.JSX.Element {
  if (period === 'year') return <span aria-hidden data-ticket-chip="year" className="files-tape block w-[42px]" data-size="small"><Cassette title="" words={false} label="" /></span>
  return <span aria-hidden data-ticket-chip={period} className="tk-chip"><b>{issueOf(period, from)}</b>{period === 'month' && <i />}</span>
}
