package app.bunnysip.wear

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

const val WEAR_CLIENT_ID = "bunny-sip-wear"
private const val DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code"
private val JSON_TYPE = "application/json".toMediaType()

@Serializable
data class DeviceCode(
    @SerialName("device_code") val deviceCode: String,
    @SerialName("user_code") val userCode: String,
    @SerialName("expires_in") val expiresIn: Int = 600,
    val interval: Int = 5,
) {
    /** "XQ6HLV8W" -> "XQ6H-LV8W", easier to read and type. The server accepts dashes. */
    val displayCode get() = if (userCode.length == 8) "${userCode.take(4)}-${userCode.drop(4)}" else userCode
}

sealed interface TokenResult {
    data class Granted(val token: String) : TokenResult
    data object Pending : TokenResult
    data object SlowDown : TokenResult
    data object Denied : TokenResult
    data object Expired : TokenResult
}

class ApiException(val code: Int, val body: String) : IOException("HTTP $code") {
    /** The OAuth style `error` field, for example "authorization_pending". */
    val error: String? get() = runCatching { json.decodeFromString<JsonObject>(body)["error"]?.jsonPrimitive?.content }.getOrNull()
}

/** Bunny Sip backend: Better Auth device authorization (RFC 8628) under /api/auth and POST /api/sync. */
class Api(
    baseUrl: String,
    private val client: OkHttpClient = OkHttpClient.Builder().callTimeout(30, TimeUnit.SECONDS).build(),
) {
    private val base = baseUrl.trimEnd('/')

    suspend fun requestDeviceCode(): DeviceCode =
        json.decodeFromString(post("/api/auth/device/code", buildJsonObject { put("client_id", WEAR_CLIENT_ID) }.toString()))

    suspend fun pollToken(deviceCode: String): TokenResult {
        val body = buildJsonObject {
            put("grant_type", DEVICE_GRANT)
            put("device_code", deviceCode)
            put("client_id", WEAR_CLIENT_ID)
        }
        return try {
            val answer = json.decodeFromString<JsonObject>(post("/api/auth/device/token", body.toString()))
            TokenResult.Granted(answer.getValue("access_token").jsonPrimitive.content)
        } catch (e: ApiException) {
            if (e.code != 400) throw e
            when (e.error) {
                "authorization_pending" -> TokenResult.Pending
                "slow_down" -> TokenResult.SlowDown
                "access_denied" -> TokenResult.Denied
                else -> TokenResult.Expired // expired_token, invalid_grant: start over with a new code
            }
        }
    }

    /** Polls until the phone approves, or returns null when the code is denied or expires. Network hiccups keep polling. */
    suspend fun awaitToken(code: DeviceCode): String? {
        var interval = code.interval.coerceAtLeast(1)
        var waited = 0
        while (waited < code.expiresIn) {
            delay(interval * 1000L)
            waited += interval
            val result = try {
                pollToken(code.deviceCode)
            } catch (e: IOException) {
                if (e is ApiException && e.code in 400..499 && e.code != 429) return null
                TokenResult.Pending
            }
            when (result) {
                is TokenResult.Granted -> return result.token
                TokenResult.Pending -> Unit
                TokenResult.SlowDown -> interval += 5
                TokenResult.Denied, TokenResult.Expired -> return null
            }
        }
        return null
    }

    suspend fun sync(token: String, request: SyncRequest): SyncResponse =
        json.decodeFromString(post("/api/sync", json.encodeToString(request), token))

    suspend fun signOut(token: String) {
        post("/api/auth/sign-out", "{}", token)
    }

    private suspend fun post(path: String, body: String, token: String? = null): String = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(base + path)
            .post(body.toRequestBody(JSON_TYPE))
            .apply { if (token != null) header("Authorization", "Bearer $token") }
            .build()
        client.newCall(request).execute().use { response ->
            val text = response.body.string()
            if (!response.isSuccessful) throw ApiException(response.code, text.take(500))
            text
        }
    }
}
