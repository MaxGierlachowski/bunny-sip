package app.bunnysip.wear

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

class DayTest {
    private val berlin = ZoneId.of("Europe/Berlin")

    private fun entry(id: String, at: String, ml: Int = 250, drink: String = "water", deleted: Boolean = false) =
        DrinkEntry(id, drink, ml, loggedAt = at, updatedAt = at, deletedAt = if (deleted) at else null)

    @Test
    fun `night owl drinks before the day start count for yesterday`() {
        // 02:30 in Berlin (01:30 UTC) belongs to the 6th when the day starts at 04:00.
        assertEquals(LocalDate.of(2026, 12, 6), dayOf(Instant.parse("2026-12-07T01:30:00Z"), berlin, "04:00"))
        assertEquals(LocalDate.of(2026, 12, 7), dayOf(Instant.parse("2026-12-07T03:00:00Z"), berlin, "04:00"))
        assertEquals(LocalDate.of(2026, 12, 7), dayOf(Instant.parse("2026-12-07T01:30:00Z"), berlin, "00:00"))
    }

    @Test
    fun `today keeps live entries of the current day, newest first`() {
        val state = WatchState(
            entries = listOf(
                entry("a", "2026-12-07T06:00:00Z"),
                entry("b", "2026-12-07T09:00:00Z"),
                entry("old", "2026-12-07T02:00:00Z"), // 03:00 Berlin, still yesterday
                entry("gone", "2026-12-07T08:00:00Z", deleted = true),
            ),
        )
        val ids = todayEntries(state, Instant.parse("2026-12-07T12:00:00Z"), berlin).map { it.id }
        assertEquals(listOf("b", "a"), ids)
    }

    @Test
    fun `effective ml uses hydration factors`() {
        val entries = listOf(
            entry("1", "2026-12-07T06:00:00Z", 250, "water"),
            entry("2", "2026-12-07T06:00:00Z", 250, "milk"),
            entry("3", "2026-12-07T06:00:00Z", 500, "sports"),
            entry("4", "2026-12-07T06:00:00Z", 300, "soup"),
            entry("5", "2026-12-07T06:00:00Z", 200, "coffee"),
        )
        assertEquals(250 + 300 + 550 + 270 + 200, effectiveMl(entries))
    }

    @Test
    fun `goal and day start come from synced settings`() {
        val state = WatchState(
            entries = listOf(entry("a", "2026-12-07T05:30:00Z", 500)),
            settings = WatchSettings(goalMl = 2500, dayStart = "07:00"),
        )
        // 06:30 Berlin is before the 07:00 day start, so at 08:00 that drink belongs to yesterday.
        val today = today(state, Instant.parse("2026-12-07T07:00:00Z"), berlin)
        assertEquals(2500, today.goalMl)
        assertEquals(0, today.drunkMl)
    }

    @Test
    fun `moods follow pace and are never angry`() {
        val settings = WatchSettings(goalMl = 2000, wake = "07:00", sleep = "23:00")
        assertEquals(Mood.Sleepy, mood(0, settings, LocalTime.of(8, 0)))
        assertEquals(Mood.Thirsty, mood(250, settings, LocalTime.of(17, 0)))
        assertEquals(Mood.Happy, mood(1250, settings, LocalTime.of(17, 0)))
        assertEquals(Mood.Celebrating, mood(2000, settings, LocalTime.of(9, 0)))
    }

    @Test
    fun `day fraction handles a waking window across midnight`() {
        assertEquals(0f, dayFraction(LocalTime.of(6, 0), "07:00", "23:00"))
        assertEquals(0.5f, dayFraction(LocalTime.of(15, 0), "07:00", "23:00"))
        assertEquals(1f, dayFraction(LocalTime.of(23, 30), "07:00", "23:00"))
        assertEquals(0.75f, dayFraction(LocalTime.of(0, 0), "12:00", "04:00"))
    }

    @Test
    fun `progress is clamped`() {
        assertEquals(0.5f, progress(1000, 2000))
        assertEquals(1f, progress(3000, 2000))
        assertEquals(0f, progress(100, 0))
    }
}
