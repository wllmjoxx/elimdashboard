package expo.modules.liquidglass

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.util.Log
import android.view.FrameMetrics
import android.view.Window
import androidx.annotation.RequiresApi

/**
 * How much glass this phone can afford.
 *
 * LENS: blur plus light bending at the rim (Android 13+, 6 GB and up).
 * BLUR: blur only (Android 12+, 4 GB and up).
 * SOLID: a nearly opaque panel, no work for the GPU.
 *
 * The first choice comes from the phone itself. While the app runs, the time
 * the GPU really needs per frame is watched, and a phone that cannot keep up
 * goes one level down.
 */
object GlassLevel {
  const val SOLID = 0
  const val BLUR = 1
  const val LENS = 2

  private const val PREFS = "liquid-glass"
  private const val WINDOW = 180 // frames looked at together
  private const val SLOW_SHARE = 0.25 // share of slow frames that is too much
  private const val BUDGET = 0.75 // of a frame's time, for the GPU alone

  @Volatile
  var current = SOLID
    private set

  var onChange: ((Int) -> Unit)? = null

  private var watching: Window? = null
  private var listener: Window.OnFrameMetricsAvailableListener? = null
  private var thread: HandlerThread? = null

  fun prepare(context: Context) {
    val app = context.applicationContext
    val saved = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(key(), LENS)
    var level = minOf(supported(app), saved)

    if ((app.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isPowerSaveMode == true) {
      level = minOf(level, BLUR - 1)
    }

    current = level
  }

  /** The glass went wrong on this phone: plain panels from now on. */
  fun giveUp(error: Throwable) {
    Log.w("LiquidGlass", "Glass switched off", error)
    if (current == SOLID) return
    current = SOLID
    runCatching { onChange?.invoke(SOLID) }
  }

  private fun supported(context: Context): Int {
    val activity = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return SOLID
    val memory = ActivityManager.MemoryInfo().also { activity.getMemoryInfo(it) }
    // Phones report a little less than what is printed on the box.
    val gigabytes = memory.totalMem / 1_073_741_824.0

    return when {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S || activity.isLowRamDevice || gigabytes < 3.4 -> SOLID
      Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || gigabytes < 5.2 -> BLUR
      else -> LENS
    }
  }

  /** A system update can make a phone faster, so the memory is per version. */
  private fun key() = "level-${Build.VERSION.SDK_INT}"

  fun watch(activity: Activity) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || current == SOLID || watching === activity.window) {
      return
    }

    stop()
    startWatching(activity)
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun startWatching(activity: Activity) {
    val rate = activity.display?.refreshRate?.takeIf { it > 1f } ?: 60f
    // 120 Hz phones may take the time of a 60 Hz frame before we step down.
    val budget = (1_000_000_000.0 / minOf(rate, 60f) * BUDGET).toLong()
    var frames = 0
    var slow = 0
    val context = activity.applicationContext

    val metrics = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
      // The first drawing of a screen is always slow and says nothing.
      if (frame.getMetric(FrameMetrics.FIRST_DRAW_FRAME) == 1L) return@OnFrameMetricsAvailableListener

      frames++
      if (frame.getMetric(FrameMetrics.GPU_DURATION) > budget) slow++

      if (frames >= WINDOW) {
        val tooSlow = slow > WINDOW * SLOW_SHARE
        frames = 0
        slow = 0
        if (tooSlow) stepDown(context)
      }
    }

    thread = HandlerThread("glass-metrics").also { it.start() }
    activity.window.addOnFrameMetricsAvailableListener(metrics, Handler(thread!!.looper))
    watching = activity.window
    listener = metrics
  }

  private fun stepDown(context: Context) {
    if (current == SOLID) return

    current -= 1
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(key(), current).apply()
    onChange?.invoke(current)
  }

  fun stop() {
    val window = watching
    val metrics = listener

    if (window != null && metrics != null) {
      runCatching { window.removeOnFrameMetricsAvailableListener(metrics) }
    }

    watching = null
    listener = null
    thread?.quitSafely()
    thread = null
  }
}
