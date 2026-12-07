import { Fragment } from 'react'
import { LayoutAnimationConfig } from 'react-native-reanimated'
import type { DrinkEntry, Units } from '@shared/index.ts'
import { Card, Separator } from '@/components/ui'
import { EntryRow } from './entry-row'

/** A day's drinks in one card, in the given order. Rows only animate when they are added or removed later. */
export function EntryList({ entries, units }: { entries: DrinkEntry[]; units: Units }) {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <LayoutAnimationConfig skipEntering>
        {entries.map((entry, i) => (
          <Fragment key={entry.id}>
            {i > 0 && <Separator className="ml-[72px]" />}
            <EntryRow entry={entry} units={units} />
          </Fragment>
        ))}
      </LayoutAnimationConfig>
    </Card>
  )
}
