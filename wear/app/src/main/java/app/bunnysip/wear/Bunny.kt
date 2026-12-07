package app.bunnysip.wear

import android.content.ComponentName
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.datastore.core.CorruptionException
import androidx.datastore.core.DataStoreFactory
import androidx.datastore.core.Serializer
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.SerializationException
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.security.KeyStore
import java.time.Instant
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** The watch's single source of truth: local entries (offline first), the session token and sync. */
class Bunny private constructor(private val context: Context) {
    private val store = DataStoreFactory.create(
        serializer = StateSerializer,
        corruptionHandler = ReplaceFileCorruptionHandler { WatchState() },
        produceFile = { File(context.filesDir, "bunny-sip.json") },
    )
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val syncLock = Mutex()
    private val work get() = WorkManager.getInstance(context)

    /** Null when the APK was built without a server address: the watch then works offline only. */
    val api: Api? = BuildConfig.API_URL.takeIf { it.isNotEmpty() }?.let { Api(it) }
    val state: Flow<WatchState> = store.data

    suspend fun current(): WatchState = store.data.first()

    suspend fun log(amountMl: Int, drink: String = "water"): DrinkEntry {
        val time = now()
        val entry = DrinkEntry(uuidV7(), drink, amountMl, loggedAt = time, updatedAt = time)
        store.updateData { it.copy(entries = it.entries + entry, pending = it.pending + entry.id) }
        changed()
        return entry
    }

    /** Deletes as a tombstone so the deletion syncs too. */
    suspend fun remove(id: String) {
        val time = now()
        store.updateData { s ->
            s.copy(
                entries = s.entries.map { if (it.id == id) it.copy(deletedAt = time, updatedAt = time) else it },
                pending = s.pending + id,
            )
        }
        changed()
    }

    private suspend fun changed() {
        refreshSurfaces()
        requestSync(delaySeconds = 5)
    }

    fun refreshSurfaces() {
        TileService.getUpdater(context).requestUpdate(BunnyTileService::class.java)
        ComplicationDataSourceUpdateRequester
            .create(context, ComponentName(context, ProgressComplication::class.java))
            .requestUpdateAll()
    }

    /** Debounced sync via WorkManager: every new request replaces the waiting one, so a burst of logs syncs once. */
    suspend fun requestSync(delaySeconds: Long = 0) {
        if (api == null || current().encryptedToken == null) return
        val request = OneTimeWorkRequestBuilder<SyncWorker>()
            .setInitialDelay(delaySeconds, TimeUnit.SECONDS)
            .setConstraints(online)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        work.enqueueUniqueWork("sync", ExistingWorkPolicy.REPLACE, request)
    }

    /** One round trip per 1000 pushed entries. Returns false when it should be retried later. */
    suspend fun sync(): Boolean = syncLock.withLock {
        val api = api ?: return true
        val start = current()
        val encrypted = start.encryptedToken ?: return true
        // The Keystore key is gone (e.g. data restored onto another watch): drop the session so the watch can pair again.
        val token = TokenCipher.decrypt(encrypted) ?: run {
            forgetSession()
            return true
        }
        val pushed = start.entries.filter { it.id in start.pending }
        try {
            for (chunk in pushed.chunked(1000).ifEmpty { listOf(emptyList()) }) {
                val response = api.sync(token, SyncRequest(current().cursor, chunk))
                store.updateData { applySync(it, chunk, response, Instant.now()) }
            }
            refreshSurfaces()
            true
        } catch (e: ApiException) {
            if (e.code == 401) forgetSession()
            e.code in 400..499 && e.code != 429 // a client error does not get better with retries
        } catch (_: IOException) {
            false
        }
    }

    /** Stores the session from the device flow and uploads everything this watch has. */
    suspend fun signIn(token: String) {
        val encrypted = TokenCipher.encrypt(token)
        store.updateData { s -> s.copy(encryptedToken = encrypted, cursor = 0, pending = s.entries.map { it.id }.toSet()) }
        work.enqueueUniquePeriodicWork(
            "periodic-sync",
            ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<SyncWorker>(1, TimeUnit.HOURS).setConstraints(online).build(),
        )
        requestSync()
    }

    /** Local data stays on the watch. The server session is revoked in the background when possible. */
    suspend fun signOut() {
        val token = current().encryptedToken?.let(TokenCipher::decrypt)
        forgetSession()
        if (token != null) scope.launch {
            try {
                api?.signOut(token)
            } catch (_: IOException) {
                // Offline: the session simply expires on the server.
            }
        }
    }

    private suspend fun forgetSession() {
        work.cancelUniqueWork("periodic-sync")
        work.cancelUniqueWork("sync")
        store.updateData { it.copy(encryptedToken = null, cursor = 0) }
    }

    companion object {
        private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        @Volatile private var instance: Bunny? = null

        fun get(context: Context): Bunny =
            instance ?: synchronized(this) { instance ?: Bunny(context.applicationContext).also { instance = it } }
    }
}

class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result =
        if (Bunny.get(applicationContext).sync()) Result.success() else Result.retry()
}

private object StateSerializer : Serializer<WatchState> {
    override val defaultValue = WatchState()

    override suspend fun readFrom(input: InputStream): WatchState = try {
        json.decodeFromString(input.readBytes().decodeToString())
    } catch (e: SerializationException) {
        throw CorruptionException("Unreadable watch state", e)
    }

    override suspend fun writeTo(t: WatchState, output: OutputStream) =
        output.write(json.encodeToString(t).encodeToByteArray())
}

/** AES-GCM with a key that never leaves the Android Keystore. The stored blob is iv + ciphertext, base64. */
private object TokenCipher {
    private const val ALIAS = "bunny-sip-session"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"

    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(spec) }.generateKey()
    }

    fun encrypt(plain: String): String {
        val cipher = Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, key()) }
        return Base64.encodeToString(cipher.iv + cipher.doFinal(plain.encodeToByteArray()), Base64.NO_WRAP)
    }

    fun decrypt(blob: String): String? = runCatching {
        val bytes = Base64.decode(blob, Base64.NO_WRAP)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, 12))
        cipher.doFinal(bytes, 12, bytes.size - 12).decodeToString()
    }.getOrNull()
}
