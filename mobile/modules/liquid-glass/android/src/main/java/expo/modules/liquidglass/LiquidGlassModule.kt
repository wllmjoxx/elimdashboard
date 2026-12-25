package expo.modules.liquidglass

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LiquidGlassModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LiquidGlass")

    Events("onLevelChange")

    OnCreate {
      appContext.reactContext?.let(GlassLevel::prepare)
      GlassLevel.onChange = { level -> sendEvent("onLevelChange", mapOf("level" to level)) }
    }

    OnActivityEntersForeground {
      appContext.currentActivity?.let(GlassLevel::watch)
    }

    OnActivityEntersBackground {
      GlassLevel.stop()
    }

    OnDestroy {
      GlassLevel.onChange = null
      GlassLevel.stop()
    }

    Function("getLevel") { GlassLevel.current }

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
