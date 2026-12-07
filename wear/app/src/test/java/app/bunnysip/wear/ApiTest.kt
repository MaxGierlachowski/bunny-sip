package app.bunnysip.wear

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class ApiTest {
    private val server = MockWebServer()
    private lateinit var api: Api

    @Before
    fun start() {
        server.start()
        api = Api(server.url("/").toString())
    }

    @After
    fun stop() = server.close()

    private fun respond(code: Int, body: String) = server.enqueue(MockResponse.Builder().code(code).body(body).build())

    private fun RecordedRequest.json(): JsonObject = json.decodeFromString(body!!.utf8())

    private fun pending() = respond(400, """{"error":"authorization_pending","error_description":"Authorization pending"}""")

    @Test
    fun `requests a device code for the wear client`() = runTest {
        respond(200, """{"device_code":"dev","user_code":"XQ6HLV8W","verification_uri":"bunnysip://connect-watch","expires_in":600,"interval":5}""")
        val code = api.requestDeviceCode()
        assertEquals("XQ6H-LV8W", code.displayCode)
        assertEquals(5, code.interval)
        val request = server.takeRequest()
        assertEquals("/api/auth/device/code", request.url.encodedPath)
        assertEquals("bunny-sip-wear", request.json()["client_id"]!!.jsonPrimitive.content)
    }

    @Test
    fun `polls until approved, slowing down when asked`() = runTest {
        pending()
        respond(400, """{"error":"slow_down","error_description":"Slow down"}""")
        respond(200, """{"access_token":"session-token","token_type":"Bearer","expires_in":7776000,"scope":""}""")
        val token = api.awaitToken(DeviceCode("dev", "XQ6HLV8W", expiresIn = 600, interval = 5))
        assertEquals("session-token", token)
        val body = server.takeRequest().json()
        assertEquals("urn:ietf:params:oauth:grant-type:device_code", body["grant_type"]!!.jsonPrimitive.content)
        assertEquals("dev", body["device_code"]!!.jsonPrimitive.content)
        assertEquals("/api/auth/device/token", server.takeRequest().url.encodedPath)
    }

    @Test
    fun `stops when denied or expired`() = runTest {
        respond(400, """{"error":"access_denied","error_description":"Access denied"}""")
        assertNull(api.awaitToken(DeviceCode("dev", "XQ6HLV8W", expiresIn = 600, interval = 5)))
        respond(400, """{"error":"expired_token","error_description":"Expired"}""")
        assertNull(api.awaitToken(DeviceCode("dev", "XQ6HLV8W", expiresIn = 600, interval = 5)))
    }

    @Test
    fun `gives up when the code lifetime is over`() = runTest {
        repeat(3) { pending() }
        assertNull(api.awaitToken(DeviceCode("dev", "XQ6HLV8W", expiresIn = 15, interval = 5)))
        assertEquals(3, server.requestCount)
    }

    @Test
    fun `sync sends bearer token, cursor and entries and parses the answer`() = runTest {
        respond(
            200,
            """{"cursor":4,"entries":[{"id":"a","drink":"milk","amountMl":200,"loggedAt":"2026-12-07T08:00:00.000Z",
               "updatedAt":"2026-12-07T08:00:00.000Z","deletedAt":null}],
               "settings":{"goalMl":2400,"units":"ml","dayStart":"05:00","wake":"07:00","sleep":"23:00",
               "reminders":{"enabled":true,"intervalMin":90,"smart":true},"bunnyName":"Hops","outfit":"wizard","fur":"cocoa","companion":"bird","cups":[],
               "updatedAt":"2026-12-07T07:00:00.000Z"}}""",
        )
        val entry = DrinkEntry("b", "water", 250, "2026-12-07T09:00:00Z", "2026-12-07T09:00:00Z")
        val answer = api.sync("tok", SyncRequest(cursor = 3, entries = listOf(entry)))
        assertEquals(4, answer.cursor)
        assertEquals("milk", answer.entries.single().drink)
        assertEquals(2400, answer.settings!!.goalMl)
        assertEquals("wizard" to "cocoa", answer.settings!!.outfit to answer.settings!!.fur)

        val request = server.takeRequest()
        assertEquals("/api/sync", request.url.encodedPath)
        assertEquals("Bearer tok", request.headers["Authorization"])
        val body = request.json()
        assertEquals(3, body["cursor"]!!.jsonPrimitive.int)
        val sent = body["entries"]!!.jsonArray.single().jsonObject
        assertEquals(250, sent["amountMl"]!!.jsonPrimitive.int)
        assertFalse("deletedAt" in sent) // optional, omitted while not deleted
        assertFalse("settings" in body) // the watch never pushes settings
    }

    @Test
    fun `sync surfaces http errors with their status`() = runTest {
        respond(401, """{"error":"Unauthorized"}""")
        val error = runCatching { api.sync("bad", SyncRequest(0, emptyList())) }.exceptionOrNull()
        assertEquals(401, (error as ApiException).code)
    }
}
