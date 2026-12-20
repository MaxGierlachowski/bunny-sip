/**
 * The contract between app, server and watch. Volumes are integer millilitres, timestamps ISO 8601 in UTC.
 * Keep this file free of runtime code except constants, so every package can import it.
 */

export const DRINK_IDS = ['water', 'sparkling', 'tea', 'coffee', 'milk', 'juice', 'soda', 'smoothie', 'soup', 'sports', 'other'] as const
export type DrinkId = (typeof DRINK_IDS)[number]

export type DrinkEntry = {
  /** UUID v7, created on the device that logged the drink. */
  id: string
  drink: DrinkId
  amountMl: number
  /** When the drink was had (can be backfilled). */
  loggedAt: string
  /** Last change, decides conflicts (last write wins). */
  updatedAt: string
  /** Set when deleted. Deleted entries stay as tombstones so the deletion syncs. */
  deletedAt?: string | null
}

export type Units = 'ml' | 'oz'

export type Cup = { id: string; name: string; drink: DrinkId; amountMl: number }

export type ReminderSettings = {
  enabled: boolean
  /** Minutes between reminders. */
  intervalMin: 60 | 90 | 120 | 180
  /** Skip and stop rules (Plan 2.1.6). */
  smart: boolean
}

export type Settings = {
  goalMl: number
  units: Units
  /** Local time "HH:mm" when a new day starts, default "04:00". */
  dayStart: string
  wake: string
  sleep: string
  reminders: ReminderSettings
  bunnyName: string
  /** Worn outfit id, also shown on the watch; null for none. */
  outfit: string | null
  /** Fur colour id, 'snow' when missing; also shown on the watch. */
  fur?: string | null
  /** Ids of shop items bought with coins. */
  wardrobe?: string[]
  /** Animated friend next to the bunny (COMPANION_IDS), none when missing. */
  companion?: string | null
  /** Weather animation on the Today screen (WEATHER_IDS), none when missing. */
  weather?: string | null
  /** Today backdrop (SCENE_IDS), the meadow when missing. */
  scene?: string | null
  /** Favourite cups shown as quick add buttons, in order. */
  cups: Cup[]
  weightKg?: number | null
  activity?: 'low' | 'medium' | 'high'
  /** Push notifications when friends drink or reach their goal; on when missing. */
  friendAlerts?: boolean
  /** Colour theme (COLOR_THEMES), Erdbeere when missing. Light or dark still follows the system. */
  colorTheme?: ColorTheme | null
  /** Christmas look from 1 December to 6 January; on when missing. */
  christmasLook?: boolean
  /** Plus drink buddy shown instead of the bunny (BUDDY_IDS), the bunny when missing or when Plus ended. */
  buddy?: string | null
  /** Plus bonus path: week key to distance walked on the bonus section (0..1), recorded while Plus was active. */
  bonus?: Record<string, number>
  /** Plus challenges claimed, as "YYYY-MM:challengeId". */
  challenges?: string[]
  updatedAt: string
}

export const COLOR_THEMES = ['erdbeere', 'lavendel', 'salbei', 'pfirsich'] as const
export type ColorTheme = (typeof COLOR_THEMES)[number]

/** POST /api/sync request: changes made locally since the last sync. */
export type SyncRequest = {
  /** Server cursor from the last answer, 0 for the first sync. */
  cursor: number
  entries: DrinkEntry[]
  settings?: Settings | null
  /** Today's numbers for friends, sent by the phone on every sync. */
  status?: FriendStatus | null
}

/** POST /api/sync answer: everything changed on the server since the request cursor, including the pushed rows. */
export type SyncResponse = {
  cursor: number
  entries: DrinkEntry[]
  settings: Settings | null
  /** Coins received from and sent to friends, all time. */
  gifts?: GiftTotals
  /** Plus status, bought coins and mystery boxes, kept by the server. */
  store?: StoreState
}

/** What friends see of a user. Computed on the phone (it knows the local day) and stored by the server. */
export type FriendStatus = {
  /** Local day of todayMl (Settings.dayStart applied). */
  dayKey: string
  todayMl: number
  goalMl: number
  /** Monday of the current week and the daily goals walked on its path, 0..PATH_DAYS. */
  weekKey: string
  weekWalked: number
  streakDays: number
  /** Coins earned from the history minus coins spent in the shop, gifts not included. */
  coins: number
  updatedAt: string
}

export type GiftTotals = { received: number; sent: number }

export type Rarity = 'normal' | 'epic' | 'legendary'

export type PlusStatus = {
  active: boolean
  /** End of the paid or trial period, null when unknown or lifetime. */
  until: string | null
  plan: 'yearly' | 'monthly' | null
  trial: boolean
  /** False once the subscription was cancelled and runs out; only the store SDK on the device knows. */
  willRenew?: boolean
}

/** What the server keeps for purchases. Coins and items here come on top of what the history earns. */
export type StoreState = {
  plus: PlusStatus
  /** Coins from coin packs, monthly Plus coins and boxes that paid out coins. */
  coins: number
  /** Mystery boxes bought with real money, all time. */
  boxesBought: number
  /** Box sources already opened: 'bought:<n>', 'bonus:<weekKey>', 'challenge:<YYYY-MM:id>'. */
  opened: string[]
  /** Items won from mystery boxes. */
  items: string[]
}

/** POST /api/shop/box answer. */
export type BoxResult = { source: string; item: string | null; rarity: Rarity; coins: number; store: StoreState }

/** A user as other users see them. */
export type PublicProfile = {
  id: string
  /** Account name. */
  name: string
  bunnyName: string
  fur: string | null
  outfit: string | null
  /** The drink buddy drawn instead of the bunny, only while the user has Plus. */
  buddy: string | null
}

export type Friend = PublicProfile & {
  /** Null until the friend's phone has synced once with this version. */
  status: FriendStatus | null
  /** Coins to spend: status.coins plus gifts received minus gifts sent. */
  balance: number
}

export type FriendRequest = PublicProfile & { createdAt: string }

export type Gift = { id: string; fromId: string; toId: string; amount: number; createdAt: string }

/** GET /api/friends */
export type FriendsResponse = {
  /** This user's id, to tell sent from received gifts. */
  me: string
  friends: Friend[]
  /** Requests to this user, newest first. */
  incoming: FriendRequest[]
  /** Requests this user sent that are still open. */
  outgoing: FriendRequest[]
  /** The latest 20 gifts this user sent or received, newest first. */
  gifts: Gift[]
}

export type FriendRelation = 'none' | 'self' | 'friends' | 'outgoing' | 'incoming'

/** POST /api/friends/search: exact e-mail match only, so addresses cannot be guessed by prefix. */
export type FriendSearchResponse = { user: PublicProfile | null; relation: FriendRelation }

/** Coins one gift may carry. */
export const MAX_GIFT = 1000

/** Push notification kinds; the payload carries `kind` and the friend's `friendId`. */
export type PushKind = 'request' | 'accepted' | 'drink' | 'goal' | 'gift' | 'nudge'

/** UI languages with translated copy in the shared package. */
export type Lang = 'de' | 'en'

/** One message of the support chat (server/src/support.ts, proxied from Chatwoot). */
export type SupportMessage = { id: number; text: string; fromTeam: boolean; author: string | null; at: number }
