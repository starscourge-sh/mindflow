import { useState } from 'react'

import { X } from '@/components/ui/icons'
import { Input } from '@/components/ui/input'
import { chime } from '@/lib/sound'
import { haligtree, type Settings, type Task } from '@/lib/haligtree'
import { blockedSite, hostOf, siteSaid, sitesIn, throughOf, withAlways, withThrough } from '../../../../main/site-hosts'
import { Island, Tip, toast } from './ui'
import { SiteIcon } from './site-block-field'

/**
 * The sites a task lets through while a session runs on it (the owner, 7 Dec: "im doing a task that literally requires
 * me to study my twitter bookmarks ... so i think that site blocker needs to be on the task as well"). Each site a chip
 * with its ×; a blocked site the task links to is offered in one click; any other is typed in. The block page's "Let it
 * through for this task" adds to the same list (main/site-block.ts).
 */
export function TaskSites({ task, settings }: { task: Task; settings: Settings }): React.JSX.Element | null {
  const [typed, setTyped] = useState('')
  const through = throughOf(task.sitesThrough)
  const list = settings.alwaysBlock ? withAlways(settings.blockSites) : settings.blockSites
  // A blocked site the task itself links to: the likeliest one it needs.
  const linked = task.link ? blockedSite(task.link, list) : null
  const offer = linked && !through.includes(linked) ? linked : null
  const save = (next: string[], said: string, was = task.sitesThrough ?? null): void => {
    void haligtree.saveTask(task.id, { sitesThrough: next.join(' ') || null }).then(() => {
      chime('tap')
      toast(said, () => void haligtree.saveTask(task.id, { sitesThrough: was }))
    })
  }
  // The sites a session blocks are the only ones worth letting through: offered as chips, the typed words narrowing
  // them (by the site or the name it goes by, "twi" is Twitter), the task's own link left to its line above.
  const words = typed.trim().toLowerCase()
  // Only while typing, and a few: all of them at once was a wall of sites under a field (the owner, 7 Dec: "we dont
  // need to show all of that at once").
  const offers = words ? sitesIn(list).filter((site) => !through.includes(site) && site !== offer && (site.includes(words) || siteSaid(site).toLowerCase().includes(words))).slice(0, 4) : []
  const add = (site: string): void => save(throughOf(withThrough(task.sitesThrough, site)), `${siteSaid(site)} is let through in this task’s sessions`)
  return (
    <Island compact title="Let through in its sessions">
      {through.length > 0 && (
        <div data-task-sites className="flex flex-wrap gap-1 p-1.5">
          {through.map((site) => (
            <span key={site} data-task-site={site} className="flex items-center gap-1.5 rounded-md bg-accent py-0.5 pr-0.5 pl-1.5 text-control">
              <SiteIcon site={site} size={14} />
              {siteSaid(site)}
              <Tip label={`Block ${siteSaid(site)} in this task’s sessions again`}>
                <button type="button" aria-label={`Take ${siteSaid(site)} off`} className="grid size-5 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-background/60 hover:text-foreground"
                  onClick={() => save(through.filter((one) => one !== site), `${siteSaid(site)} is blocked in this task’s sessions again`)}>
                  <X className="size-3" />
                </button>
              </Tip>
            </span>
          ))}
        </div>
      )}
      {offer && (
        <button type="button" data-task-site-offer={offer} onClick={() => add(offer)}
          className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-control hover:bg-accent">
          <SiteIcon site={offer} size={14} />
          <span>Let {siteSaid(offer)} through: this task links to it</span>
        </button>
      )}
      <Input aria-label="A site to let through" value={typed} placeholder={through.length ? 'Another site…' : 'Type a blocked site this task needs…'}
        className="h-8 px-2.5 text-control"
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          // The first blocked site that matches, else the site as typed.
          const site = (words && offers[0]) || hostOf(typed)
          if (!site) return void chime('nope')
          setTyped('')
          add(site)
        }} />
      {offers.length > 0 && (
        <div data-task-site-offers className="flex flex-col gap-0.5 p-1">
          {offers.map((site, at) => (
            <button key={site} type="button" data-task-site-pick={site} onClick={() => (setTyped(''), add(site))}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-control text-muted-foreground hover:bg-accent hover:text-foreground ${at === 0 ? 'bg-accent text-foreground' : ''}`}>
              <SiteIcon site={site} size={14} />
              {siteSaid(site)}
            </button>
          ))}
        </div>
      )}
    </Island>
  )
}
