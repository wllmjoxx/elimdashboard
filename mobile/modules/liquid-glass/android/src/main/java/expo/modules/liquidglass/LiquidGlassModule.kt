package expo.modules.liquidglass

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LiquidGlassModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LiquidGlass")

    Events("onLevelChange")

    OnCreate {
      // Glass is decoration: whatever goes wrong here must not close the app.
      runCatching { appContext.reactContext?.let(GlassLevel::prepare) }.onFailure(GlassLevel::giveUp)
      // So is the sound.
      runCatching { appContext.reactContext?.let(DropSound::prepare) }
      GlassLevel.onChange = { level -> runCatching { sendEvent("onLevelChange", mapOf("level" to level)) } }
    }

    OnActivityEntersForeground {
      runCatching { appContext.currentActivity?.let(GlassLevel::watch) }
    }

    OnActivityEntersBackground {
      GlassLevel.stop()
    }

    OnDestroy {
      GlassLevel.onChange = null
      DropSound.release()
      GlassLevel.stop()
    }

    Function("getLevel") { GlassLevel.current }

    Function("playDrop") {
      runCatching { DropSound.play() }
      Unit
    }

    View(GlassBackdropView::class) {
      Name("GlassBackdropView")
    }

    View(LiquidGlassView::class) {
      Name("LiquidGlassView")

      Prop("glassRadius") { view: LiquidGlassView, value: Float -> view.radius = value }
      Prop("blurAmount") { view: LiquidGlassView, value: Float -> view.blur = value }
      Prop("glassTint") { view: LiquidGlassView, value: Int -> view.tint = value }
      Prop("solidTint") { view: LiquidGlassView, value: Int -> view.solidTint = value }
      Prop("dark") { view: LiquidGlassView, value: Boolean -> view.dark = value }
    }
  }
}
