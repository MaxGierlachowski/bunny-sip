package app.bunnysip.wear

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.activity.ComponentActivity
import androidx.compose.ui.graphics.toArgb
import androidx.lifecycle.lifecycleScope
import androidx.wear.protolayout.ActionBuilders.launchAction
import androidx.wear.protolayout.layout.box
import androidx.wear.protolayout.layout.column
import androidx.wear.protolayout.material3.ColorScheme
import androidx.wear.protolayout.material3.MaterialScope
import androidx.wear.protolayout.material3.ProgressIndicatorColors
import androidx.wear.protolayout.material3.Typography
import androidx.wear.protolayout.material3.circularProgressIndicator
import androidx.wear.protolayout.material3.primaryLayout
import androidx.wear.protolayout.material3.text
import androidx.wear.protolayout.material3.textEdgeButton
import androidx.wear.protolayout.modifiers.LayoutModifier
import androidx.wear.protolayout.modifiers.clickable
import androidx.wear.protolayout.modifiers.contentDescription
import androidx.wear.protolayout.types.argb
import androidx.wear.protolayout.types.layoutString
import androidx.wear.tiles.Material3TileService
import androidx.wear.tiles.RequestBuilders.TileRequest
import androidx.wear.tiles.TileBuilders.Tile
import androidx.wear.tiles.tile
import androidx.wear.tiles.timeline
import androidx.wear.tiles.timelineEntry
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.minutes

private const val ACTION_LOG = "app.bunnysip.wear.LOG"

/** Logs the default cup from anywhere outside the app (tile), with a short haptic as confirmation. */
private suspend fun quickLog(context: Context) {
    Bunny.get(context).log(DEFAULT_AMOUNT_ML)
    context.getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
}

/** Tile: progress arc, "x / y ml" and a "+250 ml" edge button that logs without opening the app. */
class BunnyTileService : Material3TileService(
    allowDynamicTheme = false,
    defaultColorScheme = ColorScheme(
        primary = Pink.toArgb().argb,
        onPrimary = Ink.toArgb().argb,
        onSurface = Fur.toArgb().argb,
        onSurfaceVariant = Muted.toArgb().argb,
    ),
) {
    override suspend fun MaterialScope.tileResponse(requestParams: TileRequest): Tile {
        val context = this@BunnyTileService
        val today = today(Bunny.get(context).current())
        val logIntent = PendingIntent.getBroadcast(
            context, 0, Intent(context, LogReceiver::class.java).setAction(ACTION_LOG),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        // Older tile renderers cannot fire a PendingIntent: they open a tiny activity that logs and closes instead.
        val log = protoLayoutScope.clickable(
            pendingIntent = logIntent,
            id = "log",
            fallbackAction = launchAction(ComponentName(context, LogActivity::class.java)),
        )
        val open = clickable(launchAction(ComponentName(context, MainActivity::class.java)), id = "open")
        val layout = primaryLayout(
            titleSlot = { text(getString(R.string.today).layoutString) },
            mainSlot = {
                box(
                    circularProgressIndicator(
                        staticProgress = today.progress,
                        colors = ProgressIndicatorColors(Water.toArgb().argb, Card.toArgb().argb),
                    ),
                    column(
                        text("${today.drunkMl}".layoutString, typography = Typography.NUMERAL_SMALL, color = Fur.toArgb().argb),
                        text(getString(R.string.of_goal, today.goalMl).layoutString, typography = Typography.LABEL_SMALL),
                    ),
                    modifier = LayoutModifier.contentDescription(
                        getString(R.string.progress_description, today.drunkMl, today.goalMl),
                    ),
                )
            },
            bottomSlot = {
                textEdgeButton(
                    onClick = log,
                    modifier = LayoutModifier.contentDescription(getString(R.string.log_description, DEFAULT_AMOUNT_ML)),
                ) { text(getString(R.string.log_amount, DEFAULT_AMOUNT_ML).layoutString) }
            },
            onClick = open,
        )
        // Refresh now and then so the day boundary and synced changes show up without a log.
        return tile(timeline(timelineEntry(layout)), freshness = 30.minutes)
    }
}

class LogReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_LOG) return
        val result = goAsync()
        CoroutineScope(Dispatchers.Default).launch {
            try {
                quickLog(context.applicationContext)
            } finally {
                result.finish()
            }
        }
    }
}

/** Invisible trampoline for tile renderers without PendingIntent support. */
class LogActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycleScope.launch {
            quickLog(applicationContext)
            finish()
        }
    }
}

/** Complication: RANGED_VALUE (0..goal) and SHORT_TEXT with today's amount. Tapping opens the app. */
class ProgressComplication : SuspendingComplicationDataSourceService() {
    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? =
        data(request.complicationType, today(Bunny.get(this).current()))

    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, Today(drunkMl = 1250, goalMl = DEFAULT_GOAL_ML, entries = emptyList(), mood = Mood.Happy))

    private fun data(type: ComplicationType, today: Today): ComplicationData? {
        val text = PlainComplicationText.Builder(shortAmount(today.drunkMl)).build()
        val unit = if (today.drunkMl < 1000) PlainComplicationText.Builder("ml").build() else null
        val description = PlainComplicationText.Builder(
            getString(R.string.progress_description, today.drunkMl, today.goalMl),
        ).build()
        val icon = MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_drop)).build()
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return when (type) {
            ComplicationType.RANGED_VALUE -> RangedValueComplicationData.Builder(
                value = today.drunkMl.coerceAtMost(today.goalMl).toFloat(),
                min = 0f,
                max = today.goalMl.toFloat(),
                contentDescription = description,
            ).setText(text).setTitle(unit).setMonochromaticImage(icon).setTapAction(open).build()
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(text, description)
                .setTitle(unit).setMonochromaticImage(icon).setTapAction(open).build()
            else -> null
        }
    }
}
