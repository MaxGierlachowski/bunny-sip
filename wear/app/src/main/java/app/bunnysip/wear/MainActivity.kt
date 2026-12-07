package app.bunnysip.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.annotation.StringRes
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.foundation.pager.HorizontalPager
import androidx.wear.compose.foundation.pager.PagerState
import androidx.wear.compose.foundation.pager.rememberPagerState
import androidx.wear.compose.foundation.requestFocusOnHierarchyActive
import androidx.wear.compose.material3.AnimatedPage
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.CircularProgressIndicator
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.CompactButton
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.HorizontalPagerScaffold
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.SwipeToDismissBox
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.IOException
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bunny = Bunny.get(this)
        // A bezel clicks in detents (one step each), a crown sends smooth pixels.
        val lowResRotary = packageManager.hasSystemFeature("android.hardware.rotaryencoder.lowres")
        setContent { BunnyApp(bunny, lowResRotary) }
    }

    override fun onStart() {
        super.onStart()
        lifecycleScope.launch { Bunny.get(this@MainActivity).requestSync() }
    }
}

private val BunnyColors = ColorScheme(
    primary = Pink,
    onPrimary = Ink,
    primaryContainer = Pink,
    onPrimaryContainer = Ink,
    secondary = Water,
    onSecondary = Ink,
    tertiary = Carrot,
    surfaceContainerLow = Card,
    surfaceContainer = Card,
    surfaceContainerHigh = Card,
    onSurface = Fur,
    onSurfaceVariant = Muted,
    onBackground = Fur,
)

@Composable
fun BunnyApp(bunny: Bunny, lowResRotary: Boolean) {
    val state by bunny.state.collectAsState(initial = null)
    // Re-evaluate the day and the mood every half minute while the app is open.
    val now by produceState(Instant.now()) {
        while (true) {
            delay(30_000)
            value = Instant.now()
        }
    }
    var signingIn by rememberSaveable { mutableStateOf(false) }
    val pagerState = rememberPagerState { 2 }

    MaterialTheme(colorScheme = BunnyColors) {
        AppScaffold {
            val current = state ?: return@AppScaffold
            val today = remember(current, now) { today(current, now) }
            val pages = @Composable {
                Pages(pagerState, today, current, bunny, lowResRotary, onSignIn = { signingIn = true })
            }
            if (signingIn) {
                SwipeToDismissBox(onDismissed = { signingIn = false }) { isBackground ->
                    if (isBackground) pages() else SignInScreen(bunny, onDone = { signingIn = false })
                }
            } else {
                pages()
            }
        }
    }
}

@Composable
private fun Pages(
    pagerState: PagerState,
    today: Today,
    state: WatchState,
    bunny: Bunny,
    lowResRotary: Boolean,
    onSignIn: () -> Unit,
) {
    HorizontalPagerScaffold(pagerState) {
        HorizontalPager(pagerState) { page ->
            AnimatedPage(page, pagerState) {
                if (page == 0) HomePage(today, state.settings, bunny, lowResRotary) else TodayPage(today, state, bunny, onSignIn)
            }
        }
    }
}

@Composable
private fun HomePage(today: Today, settings: WatchSettings, bunny: Bunny, lowResRotary: Boolean) {
    val scope = rememberCoroutineScope()
    val haptics = LocalHapticFeedback.current
    val stepper = remember(lowResRotary) { RotaryStepper(lowResRotary) }
    var amount by rememberSaveable { mutableIntStateOf(DEFAULT_AMOUNT_ML) }
    var undoable by remember { mutableStateOf<DrinkEntry?>(null) }
    LaunchedEffect(undoable) {
        if (undoable != null) {
            delay(5_000)
            undoable = null
        }
    }
    val screen = LocalConfiguration.current.screenHeightDp
    val numberStyle = if (screen < 210) MaterialTheme.typography.numeralSmall else MaterialTheme.typography.numeralMedium
    val description = stringResource(R.string.progress_description, today.drunkMl, today.goalMl)

    ScreenScaffold {
        Box(
            Modifier
                .fillMaxSize()
                .onRotaryScrollEvent { event ->
                    val next = stepper.onRotate(amount, event.verticalScrollPixels)
                    if (next != amount) {
                        amount = next
                        haptics.performHapticFeedback(HapticFeedbackType.SegmentFrequentTick)
                    }
                    true
                }
                .requestFocusOnHierarchyActive()
                .focusable(),
        ) {
            Column(
                Modifier.fillMaxSize().padding(top = (screen * 0.14f).dp, bottom = 60.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Column(
                    Modifier.semantics(mergeDescendants = true) { contentDescription = description },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    BunnyScene(today.progress, today.mood, settings.outfit, settings.fur, Modifier.width((screen * 0.5f).dp).height((screen * 0.3f).dp))
                    Text("${today.drunkMl}", style = numberStyle, color = Fur)
                }
                val entry = undoable
                if (entry != null) {
                    CompactButton(
                        onClick = {
                            scope.launch { bunny.remove(entry.id) }
                            undoable = null
                        },
                        colors = ButtonDefaults.filledTonalButtonColors(),
                    ) { Text(stringResource(R.string.undo, entry.amountMl)) }
                } else {
                    Text(stringResource(R.string.of_goal, today.goalMl), style = MaterialTheme.typography.labelMedium, color = Muted)
                }
            }
            EdgeButton(
                onClick = {
                    val logged = amount
                    amount = DEFAULT_AMOUNT_ML
                    haptics.performHapticFeedback(HapticFeedbackType.Confirm)
                    scope.launch { undoable = bunny.log(logged) }
                },
                modifier = Modifier.align(Alignment.BottomCenter),
                buttonSize = EdgeButtonSize.Small,
            ) { Text(stringResource(R.string.log_amount, amount)) }
        }
    }
}

@Composable
private fun TodayPage(today: Today, state: WatchState, bunny: Bunny, onSignIn: () -> Unit) {
    val scope = rememberCoroutineScope()
    val listState = rememberTransformingLazyColumnState()
    val spec = rememberTransformationSpec()
    var selected by remember { mutableStateOf<String?>(null) }
    val timeFormat = remember { DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withZone(ZoneId.systemDefault()) }

    ScreenScaffold(scrollState = listState) { padding ->
        TransformingLazyColumn(state = listState, contentPadding = padding) {
            item {
                ListHeader(Modifier.transformedHeight(this, spec), transformation = SurfaceTransformation(spec)) {
                    Text(stringResource(R.string.today))
                }
            }
            if (today.entries.isEmpty()) item {
                Text(stringResource(R.string.no_drinks), color = Muted, textAlign = TextAlign.Center)
            }
            for (entry in today.entries) {
                item(key = entry.id) {
                    FilledTonalButton(
                        onClick = { selected = if (selected == entry.id) null else entry.id },
                        modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
                        transformation = SurfaceTransformation(spec),
                        label = { Text("${entry.amountMl} ml · ${stringResource(drinkName(entry.drink))}") },
                        secondaryLabel = { Text(timeFormat.format(Instant.parse(entry.loggedAt))) },
                    )
                }
                if (selected == entry.id) item(key = "remove-${entry.id}") {
                    Button(
                        onClick = {
                            selected = null
                            scope.launch { bunny.remove(entry.id) }
                        },
                        modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
                        transformation = SurfaceTransformation(spec),
                        colors = ButtonDefaults.buttonColors(containerColor = Card, contentColor = Pink),
                        label = { Text(stringResource(R.string.remove)) },
                    )
                }
            }
            item {
                Text(
                    syncStatus(state, bunny.api != null, timeFormat),
                    Modifier.padding(top = 8.dp),
                    style = MaterialTheme.typography.bodySmall,
                    color = Muted,
                    textAlign = TextAlign.Center,
                )
            }
            if (bunny.api != null) item {
                val signedIn = state.encryptedToken != null
                Button(
                    onClick = { if (signedIn) scope.launch { bunny.signOut() } else onSignIn() },
                    modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
                    transformation = SurfaceTransformation(spec),
                    colors = if (signedIn) ButtonDefaults.filledTonalButtonColors() else ButtonDefaults.buttonColors(),
                    label = { Text(stringResource(if (signedIn) R.string.sign_out else R.string.sign_in)) },
                )
            }
        }
    }
}

@Composable
private fun syncStatus(state: WatchState, hasServer: Boolean, timeFormat: DateTimeFormatter): String = when {
    !hasServer -> stringResource(R.string.offline_only)
    state.encryptedToken == null -> stringResource(R.string.not_connected)
    state.lastSyncAt == null -> stringResource(R.string.not_synced_yet)
    else -> stringResource(R.string.synced_at, timeFormat.format(Instant.parse(state.lastSyncAt)))
}

private sealed interface SignInStep {
    data object Loading : SignInStep
    data class ShowCode(val code: String) : SignInStep
    data class Failed(@param:StringRes val message: Int) : SignInStep
    data object Done : SignInStep
}

/** Device code flow: show the code, the phone approves it, the watch polls for the session token. */
@Composable
private fun SignInScreen(bunny: Bunny, onDone: () -> Unit) {
    val api = bunny.api ?: return
    var attempt by remember { mutableIntStateOf(0) }
    var step by remember { mutableStateOf<SignInStep>(SignInStep.Loading) }
    LaunchedEffect(attempt) {
        step = SignInStep.Loading
        val code = try {
            api.requestDeviceCode()
        } catch (_: IOException) {
            step = SignInStep.Failed(R.string.cant_reach)
            return@LaunchedEffect
        } catch (_: IllegalArgumentException) { // not our server (unexpected JSON)
            step = SignInStep.Failed(R.string.cant_reach)
            return@LaunchedEffect
        }
        step = SignInStep.ShowCode(code.displayCode)
        val token = api.awaitToken(code)
        if (token == null) {
            step = SignInStep.Failed(R.string.code_expired)
            return@LaunchedEffect
        }
        bunny.signIn(token)
        step = SignInStep.Done
        delay(1_500)
        onDone()
    }

    val listState = rememberTransformingLazyColumnState()
    ScreenScaffold(scrollState = listState) { padding ->
        TransformingLazyColumn(state = listState, contentPadding = padding) {
            when (val current = step) {
                SignInStep.Loading -> item { CircularProgressIndicator(Modifier.size(36.dp)) }
                is SignInStep.ShowCode -> {
                    item { Text(stringResource(R.string.your_code), style = MaterialTheme.typography.labelMedium, color = Muted) }
                    item {
                        Text(
                            current.code.replace("-", "\n"),
                            style = MaterialTheme.typography.displaySmall,
                            color = Pink,
                            textAlign = TextAlign.Center,
                        )
                    }
                    item {
                        Text(
                            stringResource(R.string.connect_instructions),
                            style = MaterialTheme.typography.bodySmall,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
                is SignInStep.Failed -> {
                    item { Text(stringResource(current.message), textAlign = TextAlign.Center) }
                    item {
                        Button(onClick = { attempt++ }, label = { Text(stringResource(R.string.try_again)) })
                    }
                }
                SignInStep.Done -> item { Text(stringResource(R.string.connected), style = MaterialTheme.typography.titleMedium, color = Mint) }
            }
        }
    }
}

@StringRes
fun drinkName(drink: String): Int = when (drink) {
    "water" -> R.string.drink_water
    "sparkling" -> R.string.drink_sparkling
    "tea" -> R.string.drink_tea
    "coffee" -> R.string.drink_coffee
    "milk" -> R.string.drink_milk
    "juice" -> R.string.drink_juice
    "soda" -> R.string.drink_soda
    "smoothie" -> R.string.drink_smoothie
    "soup" -> R.string.drink_soup
    "sports" -> R.string.drink_sports
    else -> R.string.drink_other
}
