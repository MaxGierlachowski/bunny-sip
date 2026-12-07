package app.bunnysip.wear

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class SyncTest {
    private fun entry(id: String, updatedAt: String, ml: Int = 250, deletedAt: String? = null, loggedAt: String = "2026-12-07T08:00:00Z") =
        DrinkEntry(id, "water", ml, loggedAt, updatedAt, deletedAt)

    @Test
    fun `last write wins by updatedAt`() {
        val local = listOf(entry("a", "2026-12-07T10:00:00Z", 250), entry("b", "2026-12-07T10:00:00Z", 250))
        val remote = listOf(entry("a", "2026-12-07T09:00:00.000Z", 500), entry("b", "2026-12-07T11:00:00.000Z", 300))
        val merged = merge(local, remote).associateBy { it.id }
        assertEquals(250, merged.getValue("a").amountMl)
        assertEquals(300, merged.getValue("b").amountMl)
    }

    @Test
    fun `tombstones win when newer and new remote rows are added`() {
        val local = listOf(entry("a", "2026-12-07T10:00:00Z"))
        val remote = listOf(
            entry("a", "2026-12-07T10:05:00.000Z", deletedAt = "2026-12-07T10:05:00.000Z"),
            entry("c", "2026-12-07T10:01:00.000Z"),
        )
        val merged = merge(local, remote).associateBy { it.id }
        assertEquals("2026-12-07T10:05:00.000Z", merged.getValue("a").deletedAt)
        assertTrue("c" in merged)
    }

    @Test
    fun `equal timestamps keep the server copy (normalised format)`() {
        val merged = merge(listOf(entry("a", "2026-12-07T10:00:00Z", 250)), listOf(entry("a", "2026-12-07T10:00:00.000Z", 250)))
        assertEquals("2026-12-07T10:00:00.000Z", merged.single().updatedAt)
    }

    @Test
    fun `apply sync clears pushed pending ids, keeps ones changed meanwhile, stores cursor and settings`() {
        val pushedA = entry("a", "2026-12-07T10:00:00Z")
        val pushedB = entry("b", "2026-12-07T10:00:00Z")
        // "b" was deleted on the watch while the request was in flight.
        val bNow = pushedB.copy(updatedAt = "2026-12-07T10:00:03Z", deletedAt = "2026-12-07T10:00:03Z")
        val state = WatchState(entries = listOf(pushedA, bNow), pending = setOf("a", "b"), cursor = 3)
        val response = SyncResponse(
            cursor = 7,
            entries = listOf(pushedA.copy(updatedAt = "2026-12-07T10:00:00.000Z"), entry("x", "2026-12-07T09:00:00.000Z")),
            settings = WatchSettings(goalMl = 2400, dayStart = "05:00"),
        )
        val next = applySync(state, listOf(pushedA, pushedB), response, Instant.parse("2026-12-07T10:00:05Z"))
        // "a" came back in the server's normalised format and is done, "b" changed meanwhile and stays pending.
        assertEquals(setOf("b"), next.pending)
        assertEquals(7, next.cursor)
        assertEquals(2400, next.settings.goalMl)
        assertEquals(setOf("a", "b", "x"), next.entries.map { it.id }.toSet())
    }

    @Test
    fun `apply sync forgets old synced entries but never pending ones`() {
        val old = entry("old", "2026-11-01T08:00:00Z", loggedAt = "2026-11-01T08:00:00Z")
        val oldPending = entry("oldPending", "2026-11-01T08:00:00Z", loggedAt = "2026-11-01T08:00:00Z")
        val state = WatchState(entries = listOf(old, oldPending), pending = setOf("oldPending"))
        val next = applySync(state, emptyList(), SyncResponse(1, emptyList()), Instant.parse("2026-12-07T10:00:00Z"))
        assertEquals(listOf("oldPending"), next.entries.map { it.id })
    }

    @Test
    fun `uuid v7 has version, variant and the time prefix`() {
        val id = uuidV7(0x0193_a1b2_c3d4L)
        assertTrue(id.matches(Regex("^0193a1b2-c3d4-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")))
        assertTrue(uuidV7(1000) < uuidV7(2000))
    }
}

class PaintedArtTest {
    @Test
    fun `every fur has every mood and a blink, and outfits match the phone`() {
        for ((fur, moods) in bunnyArt) {
            assertEquals(Mood.entries.toSet(), moods.keys)
            assertTrue(fur in blinkArt)
        }
        assertEquals(setOf("snow", "caramel", "cloud", "cocoa"), bunnyArt.keys)
        assertEquals(19, outfitArt.size)
        assertTrue(backOutfits.all { it in outfitArt })
    }
}
