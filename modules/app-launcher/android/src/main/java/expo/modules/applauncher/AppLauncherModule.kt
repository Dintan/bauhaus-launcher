package expo.modules.applauncher

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.provider.AlarmClock
import android.provider.Settings
import android.view.HapticFeedbackConstants
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

class AppLauncherModule : Module() {
  private var cachedApps: List<Map<String, String>>? = null
  private var isForegroundReceiversRegistered = false
  private var isPackageReceiverRegistered = false

  private val timeAndBatteryReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_TIME_TICK -> {
          sendEvent("onTimeTick", mapOf("timestamp" to System.currentTimeMillis()))
        }
        Intent.ACTION_BATTERY_CHANGED -> {
          sendEvent("onBatteryChanged", parseBatteryIntent(intent))
        }
      }
    }
  }

  private val packageChangeReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      // Invalidate in-memory cache only when an app is installed, removed, or updated.
      cachedApps = null
      sendEvent("onPackagesChanged", mapOf("timestamp" to System.currentTimeMillis()))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("AppLauncher")

    Events("onTimeTick", "onBatteryChanged", "onPackagesChanged")

    OnCreate {
      registerPackageReceiver()
    }

    OnActivityEntersForeground {
      registerForegroundReceivers()
    }

    OnActivityEntersBackground {
      unregisterForegroundReceivers()
    }

    OnDestroy {
      unregisterForegroundReceivers()
      unregisterPackageReceiver()
    }

    AsyncFunction("getInstalledApps") { forceRefresh: Boolean ->
      if (forceRefresh || cachedApps == null) {
        cachedApps = queryLaunchableApps()
      }
      cachedApps ?: emptyList()
    }

    AsyncFunction("launchApp") { packageName: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
        ?: return@AsyncFunction false
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(launchIntent)
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("openAppInfo") { packageName: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
        data = Uri.fromParts("package", packageName, null)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("openClockApp") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val alarmIntent = Intent(AlarmClock.ACTION_SHOW_ALARMS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(alarmIntent)
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("openDefaultLauncherSettings") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val intent = Intent(Settings.ACTION_HOME_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("getBatteryState") {
      val context = appContext.reactContext
      if (context == null) {
        return@AsyncFunction mapOf(
          "level" to 100,
          "isCharging" to false,
          "status" to "UNKNOWN"
        )
      }
      val stickyIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      parseBatteryIntent(stickyIntent)
    }

    AsyncFunction("isDefaultLauncher") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val homeIntent = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
      }
      val resolveInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.packageManager.resolveActivity(
          homeIntent,
          PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong())
        )
      } else {
        @Suppress("DEPRECATION")
        context.packageManager.resolveActivity(homeIntent, PackageManager.MATCH_DEFAULT_ONLY)
      }
      resolveInfo?.activityInfo?.packageName == context.packageName
    }

    Function("triggerClockTickHaptic") {
      val activity = appContext.currentActivity ?: return@Function Unit
      activity.runOnUiThread {
        activity.window?.decorView?.performHapticFeedback(
          HapticFeedbackConstants.CLOCK_TICK,
          HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
        )
      }
    }
  }

  private fun queryLaunchableApps(): List<Map<String, String>> {
    val context = appContext.reactContext ?: return emptyList()
    val pm = context.packageManager
    val selfPackage = context.packageName

    val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }

    val activities = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.queryIntentActivities(
        mainIntent,
        PackageManager.ResolveInfoFlags.of(0L)
      )
    } else {
      @Suppress("DEPRECATION")
      pm.queryIntentActivities(mainIntent, 0)
    }

    val seenPackages = HashSet<String>()
    val result = mutableListOf<Map<String, String>>()

    for (info in activities) {
      val pkg = info.activityInfo?.packageName ?: continue
      if (pkg == selfPackage || !seenPackages.add(pkg)) continue
      val label = info.loadLabel(pm)?.toString()?.trim().takeUnless { it.isNullOrEmpty() } ?: pkg
      result.add(mapOf("packageName" to pkg, "label" to label))
    }

    return result.sortedBy { it["label"]?.lowercase(Locale.getDefault()) ?: "" }
  }

  private fun parseBatteryIntent(intent: Intent?): Map<String, Any> {
    if (intent == null) {
      return mapOf("level" to 100, "isCharging" to false, "status" to "UNKNOWN")
    }
    val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
    val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1)
    val pct = if (level >= 0) ((level * 100f) / scale).toInt().coerceIn(0, 100) else 100
    val statusCode = intent.getIntExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_UNKNOWN)
    val isCharging = statusCode == BatteryManager.BATTERY_STATUS_CHARGING ||
      statusCode == BatteryManager.BATTERY_STATUS_FULL
    val status = when (statusCode) {
      BatteryManager.BATTERY_STATUS_CHARGING -> "CHARGING"
      BatteryManager.BATTERY_STATUS_FULL -> "FULL"
      BatteryManager.BATTERY_STATUS_DISCHARGING -> "DISCHARGING"
      BatteryManager.BATTERY_STATUS_NOT_CHARGING -> "IDLE"
      else -> "UNKNOWN"
    }
    return mapOf(
      "level" to pct,
      "isCharging" to isCharging,
      "status" to status
    )
  }

  private fun registerForegroundReceivers() {
    if (isForegroundReceiversRegistered) return
    val context = appContext.reactContext ?: return
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_TIME_TICK)
      addAction(Intent.ACTION_BATTERY_CHANGED)
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(timeAndBatteryReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        context.registerReceiver(timeAndBatteryReceiver, filter)
      }
      isForegroundReceiversRegistered = true
      // Emit immediate fresh battery snapshot on resume
      val sticky = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      sendEvent("onBatteryChanged", parseBatteryIntent(sticky))
      sendEvent("onTimeTick", mapOf("timestamp" to System.currentTimeMillis()))
    } catch (_: Exception) {
      // Safe no-op if context is tearing down
    }
  }

  private fun unregisterForegroundReceivers() {
    if (!isForegroundReceiversRegistered) return
    val context = appContext.reactContext
    try {
      context?.unregisterReceiver(timeAndBatteryReceiver)
    } catch (_: Exception) {
      // Already unregistered
    } finally {
      isForegroundReceiversRegistered = false
    }
  }

  private fun registerPackageReceiver() {
    if (isPackageReceiverRegistered) return
    val context = appContext.reactContext ?: return
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_PACKAGE_ADDED)
      addAction(Intent.ACTION_PACKAGE_REMOVED)
      addAction(Intent.ACTION_PACKAGE_CHANGED)
      addAction(Intent.ACTION_PACKAGE_REPLACED)
      addDataScheme("package")
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(packageChangeReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        context.registerReceiver(packageChangeReceiver, filter)
      }
      isPackageReceiverRegistered = true
    } catch (_: Exception) {
      // Safe no-op
    }
  }

  private fun unregisterPackageReceiver() {
    if (!isPackageReceiverRegistered) return
    val context = appContext.reactContext
    try {
      context?.unregisterReceiver(packageChangeReceiver)
    } catch (_: Exception) {
      // Already unregistered
    } finally {
      isPackageReceiverRegistered = false
    }
  }
}
