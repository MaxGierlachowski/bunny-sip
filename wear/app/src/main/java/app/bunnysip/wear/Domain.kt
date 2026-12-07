package app.bunnysip.wear

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.security.SecureRandom
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.roundToInt

// Pure domain logic, mirrors shared/types.ts. No Android imports, so everything here is unit tested on the JVM.

const val DEFAULT_AMOUNT_ML = 250
const val DEFAULT_GOAL_ML = 2000

val json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    encodeDefaults = true
}

@Serializable
data class DrinkEntry(
    val id: String,
    val drink: String = "water",
    val amountMl: Int,
    val loggedAt: String,
    val updatedAt: String,
    val deletedAt: String? = null,
)

/** The part of the synced Settings the watch needs. Unknown fields are ignored, the watch never pushes settings. */
@Serializable
data class WatchSettings(
    val goalMl: Int = DEFAULT_GOAL_ML,
    val dayStart: String = "04:00",
    val wake: String = "07:00",
    val sleep: String = "22:00",
    val outfit: String? = null,
    val fur: String? = null,
    val updatedAt: String? = null,
)

@Serializable
data class SyncRequest(val cursor: Long, val entries: List<DrinkEntry>)

@Serializable
data class SyncResponse(val cursor: Long, val entries: List<DrinkEntry>, val settings: WatchSettings? = null)

/** Everything the watch stores. [pending] holds ids changed locally and not yet accepted by the server. */
@Serializable
data class WatchState(
    val entries: List<DrinkEntry> = emptyList(),
    val pending: Set<String> = emptySet(),
    val settings: WatchSettings = WatchSettings(),
    val cursor: Long = 0,
    val encryptedToken: String? = null,
    val lastSyncAt: String? = null,
)

/** Beverage Hydration Index factors (PLAN 4.1). */
fun hydrationFactor(drink: String): Double = when (drink) {
    "milk" -> 1.2
    "sports" -> 1.1
    "smoothie", "soup" -> 0.9
    else -> 1.0
}

fun effectiveMl(entries: List<DrinkEntry>): Int =
    entries.sumOf { it.amountMl * hydrationFactor(it.drink) }.roundToInt()

fun progress(drunkMl: Int, goalMl: Int): Float =
    if (goalMl <= 0) 0f else (drunkMl.toFloat() / goalMl).coerceIn(0f, 1f)

fun now(): String = Instant.now().truncatedTo(ChronoUnit.MILLIS).toString()

private fun parseTime(hhmm: String, fallback: LocalTime): LocalTime =
    runCatching { LocalTime.parse(hhmm) }.getOrDefault(fallback)

/** The day an instant belongs to when days start at [dayStart] ("04:00": 02:00 still counts as yesterday). */
fun dayOf(instant: Instant, zone: ZoneId, dayStart: String): LocalDate {
    val start = parseTime(dayStart, LocalTime.of(4, 0))
    return instant.atZone(zone).toLocalDateTime()
        .minusHours(start.hour.toLong()).minusMinutes(start.minute.toLong())
        .toLocalDate()
}

/** Today's live entries, newest first. */
fun todayEntries(state: WatchState, now: Instant, zone: ZoneId): List<DrinkEntry> {
    val today = dayOf(now, zone, state.settings.dayStart)
    return state.entries
        .filter { it.deletedAt == null && dayOf(Instant.parse(it.loggedAt), zone, state.settings.dayStart) == today }
        .sortedByDescending { it.loggedAt }
}

enum class Mood { Sleepy, Thirsty, Happy, Celebrating }

/** Share of the waking window that has passed, 0 before wake and 1 after sleep. Handles windows across midnight. */
fun dayFraction(time: LocalTime, wake: String, sleep: String): Float {
    val w = parseTime(wake, LocalTime.of(7, 0)).toSecondOfDay()
    var s = parseTime(sleep, LocalTime.of(22, 0)).toSecondOfDay()
    var t = time.toSecondOfDay()
    if (s <= w) s += 86_400
    if (t < w && t + 86_400 <= s) t += 86_400
    return ((t - w).toFloat() / (s - w)).coerceIn(0f, 1f)
}

/** Same moods as the phone: never angry, at worst sleepy or thirsty. */
fun mood(drunkMl: Int, settings: WatchSettings, time: LocalTime): Mood {
    if (drunkMl >= settings.goalMl) return Mood.Celebrating
    val fraction = dayFraction(time, settings.wake, settings.sleep)
    if (drunkMl == 0 && fraction < 0.25f) return Mood.Sleepy
    val expected = settings.goalMl * fraction
    return if (drunkMl < expected - DEFAULT_AMOUNT_ML) Mood.Thirsty else Mood.Happy
}

/** Last write wins by updatedAt. On a tie the server copy wins. */
fun merge(local: List<DrinkEntry>, remote: List<DrinkEntry>): List<DrinkEntry> {
    val byId = local.associateBy { it.id }.toMutableMap()
    for (r in remote) {
        val l = byId[r.id]
        if (l == null || !Instant.parse(r.updatedAt).isBefore(Instant.parse(l.updatedAt))) byId[r.id] = r
    }
    return byId.values.toList()
}

/**
 * Applies a sync answer: merges entries, clears pending ids the server got unchanged, stores cursor and settings,
 * and forgets old synced entries (the watch only shows today).
 */
fun applySync(state: WatchState, pushed: List<DrinkEntry>, response: SyncResponse, now: Instant): WatchState {
    val entries = merge(state.entries, response.entries)
    val pushedVersion = pushed.associate { it.id to Instant.parse(it.updatedAt) }
    val pending = state.pending.filterTo(mutableSetOf()) { id ->
        val current = entries.find { it.id == id } ?: return@filterTo false
        Instant.parse(current.updatedAt) != pushedVersion[id]
    }
    val keepAfter = now.minus(Duration.ofDays(3))
    return state.copy(
        entries = entries.filter { it.id in pending || Instant.parse(it.loggedAt).isAfter(keepAfter) },
        pending = pending,
        cursor = response.cursor,
        settings = response.settings ?: state.settings,
        lastSyncAt = now.toString(),
    )
}

private val random = SecureRandom()

/** UUID v7: 48 bit unix milliseconds, version 7, variant 10, random rest. Sorts by creation time. */
fun uuidV7(millis: Long = System.currentTimeMillis()): String {
    val bytes = ByteArray(16).also(random::nextBytes)
    for (i in 0..5) bytes[i] = (millis ushr (40 - 8 * i)).toByte()
    bytes[6] = (bytes[6].toInt() and 0x0f or 0x70).toByte()
    bytes[8] = (bytes[8].toInt() and 0x3f or 0x80).toByte()
    val hex = bytes.joinToString("") { "%02x".format(it) }
    return "${hex.take(8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}"
}

/**
 * Turns rotary input into 50 ml steps. A bezel (low-res) moves one step per detent, a crown accumulates pixels.
 * Returns the new amount; the caller plays a haptic tick when it changed.
 */
class RotaryStepper(
    private val lowRes: Boolean,
    private val pxPerStep: Float = 40f,
    val stepMl: Int = 50,
    val minMl: Int = 50,
    val maxMl: Int = 1000,
) {
    private var accumulated = 0f

    fun onRotate(amountMl: Int, deltaPx: Float): Int {
        val steps = if (lowRes) {
            if (deltaPx > 0) 1 else if (deltaPx < 0) -1 else 0
        } else {
            accumulated += deltaPx
            (accumulated / pxPerStep).toInt().also { accumulated -= it * pxPerStep }
        }
        val next = (amountMl + steps * stepMl).coerceIn(minMl, maxMl)
        if (next == minMl || next == maxMl) accumulated = 0f
        return next
    }
}

/** Short text for complications: "850" (ml) or "1.3 L". */
fun shortAmount(ml: Int, locale: Locale = Locale.getDefault()): String =
    if (ml < 1000) "$ml" else String.format(locale, "%.1f L", ml / 1000.0)

/** What every surface shows: today's total, goal, entries and the bunny's mood. */
data class Today(val drunkMl: Int, val goalMl: Int, val entries: List<DrinkEntry>, val mood: Mood) {
    val progress get() = progress(drunkMl, goalMl)
}

fun today(state: WatchState, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): Today {
    val entries = todayEntries(state, now, zone)
    val drunk = effectiveMl(entries)
    return Today(drunk, state.settings.goalMl, entries, mood(drunk, state.settings, now.atZone(zone).toLocalTime()))
}
