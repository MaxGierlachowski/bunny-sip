package app.bunnysip.wear

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import kotlin.random.Random
import kotlinx.coroutines.delay

// Colours from PLAN section 3 (dark), on the watch's black background.
val Water = Color(0xFF6EC1FF)
val WaterDeep = Color(0xFF3F95E8)
val Pink = Color(0xFFFF9DBB)
val Ink = Color(0xFF3B2F3A)
val Fur = Color(0xFFF6EEF2)
val Muted = Color(0xFFA89BA6)
val Card = Color(0xFF221E2C)
val Carrot = Color(0xFFFFB066)
val Mint = Color(0xFF6FDCA1)

/** Height / width of every painted bunny and outfit image (they share one canvas). */
private const val BUNNY_ASPECT = 1.25f

/** The hero: the painted bunny leans on a glass whose water level is today's progress (like the phone's Today scene). */
@Composable
fun BunnyScene(progress: Float, mood: Mood, outfit: String?, fur: String?, modifier: Modifier = Modifier) {
    val level by animateFloatAsState(progress, spring(dampingRatio = 0.7f, stiffness = 170f), label = "water")
    BoxWithConstraints(modifier) {
        Canvas(Modifier.fillMaxSize()) {
            drawGlass(level, Rect(size.width * 0.1f, size.height * 0.3f, size.width * 0.5f, size.height))
        }
        val bunnyWidth = maxHeight / BUNNY_ASPECT
        PaintedBunny(mood, outfit, fur, Modifier.offset(x = maxWidth * 0.5f - bunnyWidth * 0.33f).size(bunnyWidth, maxHeight))
    }
}

/** Painted layers: back outfit, the bunny in its fur and mood, a blink now and then, front outfit. */
@Composable
fun PaintedBunny(mood: Mood, outfit: String?, fur: String?, modifier: Modifier = Modifier) {
    val art = bunnyArt[fur] ?: bunnyArt.getValue("snow")
    val worn = outfit?.let { outfitArt[it] }
    var blinking by remember { mutableStateOf(false) }
    val canBlink = mood == Mood.Happy || mood == Mood.Thirsty
    LaunchedEffect(canBlink) {
        while (canBlink) {
            delay(Random.nextLong(3_000, 6_000))
            blinking = true
            delay(150)
            blinking = false
        }
    }
    Box(modifier) {
        if (worn != null && outfit in backOutfits) Layer(worn)
        Layer(art.getValue(mood))
        if (blinking && canBlink) Layer(blinkArt[fur] ?: blinkArt.getValue("snow"))
        if (worn != null && outfit !in backOutfits) Layer(worn)
    }
}

@Composable
private fun Layer(@DrawableRes id: Int) {
    Image(painterResource(id), contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
}

private fun DrawScope.drawGlass(level: Float, box: Rect) {
    val inset = box.width * 0.12f
    val glass = Path().apply {
        moveTo(box.left, box.top)
        lineTo(box.right, box.top)
        lineTo(box.right - inset, box.bottom)
        lineTo(box.left + inset, box.bottom)
        close()
    }
    drawPath(glass, Color.White.copy(alpha = 0.08f))
    if (level > 0f) clipPath(glass) {
        val surface = box.bottom - box.height * level.coerceIn(0f, 1f) * 0.92f
        val wave = box.height * 0.04f
        val water = Path().apply {
            moveTo(box.left, surface)
            quadraticTo(box.left + box.width * 0.25f, surface - wave, box.center.x, surface)
            quadraticTo(box.left + box.width * 0.75f, surface + wave, box.right, surface)
            lineTo(box.right, box.bottom)
            lineTo(box.left, box.bottom)
            close()
        }
        drawPath(water, Brush.verticalGradient(listOf(Water, WaterDeep), startY = surface, endY = box.bottom))
        val bubble = box.width * 0.05f
        if (box.bottom - surface > bubble * 6) {
            drawCircle(Color.White.copy(alpha = 0.45f), bubble, Offset(box.center.x + bubble * 2, box.bottom - bubble * 3))
            drawCircle(Color.White.copy(alpha = 0.3f), bubble * 0.7f, Offset(box.center.x - bubble, box.bottom - bubble * 6))
        }
    }
    val stroke = 2.dp.toPx()
    drawPath(glass, Color.White.copy(alpha = 0.6f), style = Stroke(stroke))
    // Glass reflection along the left wall.
    drawLine(
        Color.White.copy(alpha = 0.35f),
        Offset(box.left + inset * 0.6f, box.top + box.height * 0.12f),
        Offset(box.left + inset * 1.1f, box.bottom - box.height * 0.2f),
        strokeWidth = stroke * 1.5f,
        cap = StrokeCap.Round,
    )
}
