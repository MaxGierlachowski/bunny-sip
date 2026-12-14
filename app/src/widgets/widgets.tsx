'use no memo'
// The widget library walks this JSX itself (no React render), so the React Compiler must leave the file alone.
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget, TextWidget, type HexColor } from 'react-native-android-widget'
import { t } from '@/lib/lang'
import { themeColors, type ThemeColors } from '@/theme/colors'
import type { WidgetData } from './data'
import { iconSvg } from './icons'

/** Widget names, as in the react-native-android-widget plugin config in app.json. */
export const SMALL = 'BunnySipSmall'
export const QUICK = 'BunnySipQuick'
/** Click action of a quick add cup; clickActionData carries the cup id. */
export const ADD_CUP = 'ADD_CUP'
export const PLUS_URI = 'bunnysip://plus?placement=widget'

/** The sitting bunny on its 64x80 art canvas (tools/art/build.py widgets). */
const BUNNY = require('../../assets/widgets/bunny.png')
const BAR = 84
const PANEL = 170
// Plus gradient (Doop PlusBadge solid: plus into epic).
const PLUS_FROM: HexColor = '#C93A74'
const PLUS_TO: HexColor = '#B450B3'

const hex = (color: string) => color as HexColor
const FULL = { height: 'match_parent', width: 'match_parent' } as const
type Props = { data: WidgetData; c: ThemeColors }

/** Light and dark version of a widget; the launcher picks the one matching the system. */
export function renderBunnySip(name: string, data: WidgetData) {
  const Widget = name === QUICK ? QuickWidget : SmallWidget
  const c = themeColors(data.theme)
  return { light: <Widget data={data} c={c.light} />, dark: <Widget data={data} c={c.dark} /> }
}

/** Small 2x2: today's amount of the goal, progress bar, bunny. Free; a tap opens the app. */
export function SmallWidget({ data, c }: Props) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`Bunny Sip: ${data.amount} ${data.goal}`}
      style={{ ...FULL, borderRadius: 28, backgroundColor: hex(c.card) }}
    >
      <Progress data={data} c={c} />
    </FlexWidget>
  )
}

/**
 * Medium 4x2: progress plus three quick add cups (Plus). Free users see it behind a lock; there no part of the widget
 * has its own click action, so every tap opens the paywall.
 */
export function QuickWidget({ data, c }: Props) {
  const { locked } = data
  const content = (
    <FlexWidget
      clickAction={locked ? undefined : 'OPEN_APP'}
      style={{ ...FULL, flexDirection: 'row', borderRadius: 28, backgroundColor: hex(c.card) }}
    >
      <Progress data={data} c={c} width={PANEL} />
      <FlexWidget
        style={{
          flex: 1,
          height: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          paddingHorizontal: 6,
          borderLeftWidth: 1,
          borderLeftColor: hex(c.border),
        }}
      >
        {data.cups.map((cup) => (
          <FlexWidget
            key={cup.id}
            clickAction={locked ? undefined : ADD_CUP}
            clickActionData={locked ? undefined : { cupId: cup.id }}
            accessibilityLabel={locked ? undefined : cup.a11y}
            style={{ alignItems: 'center', padding: 6, borderRadius: 18 }}
          >
            <FlexWidget style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: hex(cup.tint) }}>
              <SvgWidget svg={iconSvg(cup.icon, c.foreground)} style={{ width: 22, height: 22 }} />
            </FlexWidget>
            <TextWidget text={cup.label} style={{ marginTop: 6, fontSize: 13, fontFamily: 'Nunito_800ExtraBold', color: hex(c.foreground) }} />
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  )
  if (!locked) return content
  const unlock = t('Widget mit Plus freischalten', 'Unlock this widget with Plus')
  return (
    <OverlapWidget clickAction="OPEN_URI" clickActionData={{ uri: PLUS_URI }} accessibilityLabel={unlock} style={{ ...FULL, borderRadius: 28 }}>
      {content}
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: PLUS_URI }}
        style={{ ...FULL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 28, backgroundColor: hex(`${c.card}D9`) }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            height: 28,
            paddingLeft: 9,
            paddingRight: 12,
            borderRadius: 14,
            backgroundGradient: { from: PLUS_FROM, to: PLUS_TO, orientation: 'LEFT_RIGHT' },
          }}
        >
          <SvgWidget svg={iconSvg('sparkles', '#FFFFFF')} style={{ width: 14, height: 14, marginRight: 5 }} />
          <TextWidget text="PLUS" style={{ fontSize: 13, letterSpacing: 0.08, fontFamily: 'Nunito_800ExtraBold', color: '#FFFFFF' }} />
        </FlexWidget>
        <TextWidget text={unlock} style={{ marginTop: 8, fontSize: 14, textAlign: 'center', fontFamily: 'Nunito_800ExtraBold', color: hex(c.foreground) }} />
      </FlexWidget>
    </OverlapWidget>
  )
}

/**
 * "HEUTE", amount, goal, bar and the bunny in the bottom right corner: the whole small widget, or the fixed width left
 * panel of the medium one (then only its left corners are round).
 */
function Progress({ data, c, width }: Props & { width?: number }) {
  const filled = Math.round((BAR * data.percent) / 100)
  const right = width ? 0 : 28
  return (
    <OverlapWidget
      style={{
        height: 'match_parent',
        width: width ?? 'match_parent',
        borderTopLeftRadius: 28,
        borderBottomLeftRadius: 28,
        borderTopRightRadius: right,
        borderBottomRightRadius: right,
        backgroundGradient: { from: hex(c.secondary), to: hex(c.card), orientation: 'TOP_BOTTOM' },
      }}
    >
      <FlexWidget style={{ ...FULL, padding: 16 }}>
        <TextWidget text={t('HEUTE', 'TODAY')} style={{ fontSize: 11, letterSpacing: 0.06, fontFamily: 'Nunito_800ExtraBold', color: hex(c.mutedForeground) }} />
        <TextWidget text={data.amount} maxLines={1} style={{ fontSize: 24, fontFamily: 'Fredoka_600SemiBold', color: hex(c.waterDeep) }} />
        <TextWidget text={data.goal} maxLines={1} style={{ fontSize: 12, fontFamily: 'Nunito_700Bold', color: hex(c.mutedForeground) }} />
        <FlexWidget style={{ flex: 1, width: 'match_parent', justifyContent: 'flex-end' }}>
          <FlexWidget style={{ width: BAR, height: 8, borderRadius: 4, backgroundColor: hex(c.muted) }}>
            {filled > 0 ? <FlexWidget style={{ width: filled, height: 8, borderRadius: 4, backgroundColor: hex(c.water) }} /> : null}
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ ...FULL, alignItems: 'flex-end', justifyContent: 'flex-end', paddingRight: 6, paddingBottom: 4 }}>
        <ImageWidget image={BUNNY} imageWidth={64} imageHeight={80} />
      </FlexWidget>
    </OverlapWidget>
  )
}
