package com.sevaontime.salon

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject

private val BrandYellow = Color(0xFFFACC15)
private val BrandBlack = Color(0xFF0A0A0A)
private val BrandSurface = Color(0xFF141414)

class MainActivity : ComponentActivity() {

  private var webView: WebView? = null
  private var pendingGeoCallback: GeolocationPermissions.Callback? = null
  private var pendingGeoOrigin: String? = null
  private var pendingRouteState = mutableStateOf<String?>(null)
  private var showSetupState = mutableStateOf(false)
  private var currentUrlState = mutableStateOf("")

  private val notificationPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { /* handled gracefully */ }

  private val locationPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { perms ->
      val granted = perms[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
        perms[Manifest.permission.ACCESS_COARSE_LOCATION] == true
      pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
      pendingGeoCallback = null
      pendingGeoOrigin = null
    }

  private val tokenReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      val token = intent?.getStringExtra(SevaMessagingService.EXTRA_FCM_TOKEN) ?: return
      pushTokenToWebView(token)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()

    SevaMessagingService.ensureNotificationChannel(this)
    requestNotificationPermissionIfNeeded()
    fetchFcmTokenIfConfigured()

    val savedUrl = getStoredAppUrl()
    currentUrlState.value = savedUrl
    showSetupState.value = savedUrl.isBlank()
    pendingRouteState.value = intent?.getStringExtra(SevaMessagingService.EXTRA_ROUTE)

    val filter = IntentFilter(SevaMessagingService.ACTION_FCM_TOKEN)
    ContextCompat.registerReceiver(this, tokenReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)

    setContent {
      val appUrl by currentUrlState
      val showSetup by showSetupState
      val pendingRoute by pendingRouteState

      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(BrandBlack)
          .safeDrawingPadding()
      ) {
        if (showSetup || appUrl.isBlank()) {
          ServerSetupScreen(
            initialUrl = appUrl,
            fcmConfigured = isFirebaseReady(),
            fcmToken = SevaMessagingService.getSavedFcmToken(this@MainActivity),
            onSave = { newUrl ->
              val normalized = normalizeUrl(newUrl)
              getSharedPreferences(SevaMessagingService.PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(SevaMessagingService.KEY_APP_URL, normalized)
                .apply()
              currentUrlState.value = normalized
              showSetupState.value = false
            },
            onTestNotification = {
              SevaMessagingService.showBrandNotification(
                this@MainActivity,
                "SevaOnTime Alert",
                "Push notifications are working on your Android phone!",
                "/bookings"
              )
            }
          )
        } else {
          SevaWebViewScreen(
            baseUrl = appUrl,
            pendingRoute = pendingRoute,
            onRouteConsumed = { pendingRouteState.value = null },
            onOpenSettings = { showSetupState.value = true },
            onWebViewCreated = { wv -> webView = wv },
            onRequestLocation = { origin, callback ->
              val hasFine = ContextCompat.checkSelfPermission(
                this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION
              ) == PackageManager.PERMISSION_GRANTED
              val hasCoarse = ContextCompat.checkSelfPermission(
                this@MainActivity, Manifest.permission.ACCESS_COARSE_LOCATION
              ) == PackageManager.PERMISSION_GRANTED
              if (hasFine || hasCoarse) {
                callback.invoke(origin, true, false)
              } else {
                pendingGeoOrigin = origin
                pendingGeoCallback = callback
                locationPermissionLauncher.launch(
                  arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                  )
                )
              }
            }
          )
        }
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    val route = intent.getStringExtra(SevaMessagingService.EXTRA_ROUTE)
    if (!route.isNullOrBlank()) {
      pendingRouteState.value = route
      val base = currentUrlState.value.trimEnd('/')
      if (base.isNotBlank()) {
        webView?.loadUrl("$base$route")
      }
    }
  }

  override fun onDestroy() {
    runCatching { unregisterReceiver(tokenReceiver) }
    webView?.destroy()
    webView = null
    super.onDestroy()
  }

  private fun getStoredAppUrl(): String {
    val saved = getSharedPreferences(SevaMessagingService.PREFS_NAME, Context.MODE_PRIVATE)
      .getString(SevaMessagingService.KEY_APP_URL, "") ?: ""
    return saved.ifBlank { BuildConfig.DEFAULT_APP_URL }
  }

  private fun normalizeUrl(raw: String): String {
    val trimmed = raw.trim().trimEnd('/')
    if (trimmed.isBlank()) return ""
    return if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      trimmed
    } else {
      "https://$trimmed"
    }
  }

  private fun requestNotificationPermissionIfNeeded() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(
        this, Manifest.permission.POST_NOTIFICATIONS
      ) == PackageManager.PERMISSION_GRANTED
      if (!granted) {
        notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
      }
    }
  }

  private fun isFirebaseReady(): Boolean = runCatching {
    FirebaseApp.getApps(this).isNotEmpty()
  }.getOrDefault(false)

  private fun fetchFcmTokenIfConfigured() {
    if (!isFirebaseReady()) return
    FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
      if (task.isSuccessful && !task.result.isNullOrBlank()) {
        val token = task.result
        SevaMessagingService.saveFcmToken(this, token)
        pushTokenToWebView(token)
      }
    }
  }

  private fun pushTokenToWebView(token: String) {
    val quoted = JSONObject.quote(token)
    val js = "window.dispatchEvent(new CustomEvent('seva:fcm-token', { detail: { token: $quoted } }));"
    runOnUiThread {
      webView?.evaluateJavascript(js, null)
    }
  }

  inner class SevaJsBridge {
    @JavascriptInterface
    fun isNativeApp(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun getFcmToken(): String = SevaMessagingService.getSavedFcmToken(this@MainActivity)

    @JavascriptInterface
    fun isPushEnabled(): Boolean = isFirebaseReady()

    @JavascriptInterface
    fun showLocalNotification(title: String, body: String, route: String?) {
      SevaMessagingService.showBrandNotification(
        this@MainActivity,
        title.ifBlank { "SevaOnTime" },
        body.ifBlank { "Notification test successful!" },
        route?.ifBlank { "/bookings" } ?: "/bookings"
      )
    }

    @JavascriptInterface
    fun openServerConfig() {
      runOnUiThread { showSetupState.value = true }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  @Composable
  private fun SevaWebViewScreen(
    baseUrl: String,
    pendingRoute: String?,
    onRouteConsumed: () -> Unit,
    onOpenSettings: () -> Unit,
    onWebViewCreated: (WebView) -> Unit,
    onRequestLocation: (String?, GeolocationPermissions.Callback) -> Unit
  ) {
    var progress by remember { mutableIntStateOf(0) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var currentWv by remember { mutableStateOf<WebView?>(null) }

    BackHandler(enabled = true) {
      val wv = currentWv
      if (wv != null && wv.canGoBack()) {
        wv.goBack()
      } else {
        finish()
      }
    }

    Column(modifier = Modifier.fillMaxSize().background(BrandBlack)) {
      if (progress in 1..99) {
        LinearProgressIndicator(
          progress = { progress / 100f },
          modifier = Modifier.fillMaxWidth().height(3.dp),
          color = BrandYellow,
          trackColor = BrandBlack
        )
      }

      if (loadError != null) {
        Column(
          modifier = Modifier
            .fillMaxSize()
            .background(BrandBlack)
            .padding(24.dp),
          verticalArrangement = Arrangement.Center,
          horizontalAlignment = Alignment.CenterHorizontally
        ) {
          Text(
            text = "SevaOnTime",
            color = BrandYellow,
            fontSize = 26.sp,
            fontWeight = FontWeight.ExtraBold
          )
          Spacer(modifier = Modifier.height(10.dp))
          Text(
            text = "Could not load your server",
            color = Color.White,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
          )
          Spacer(modifier = Modifier.height(6.dp))
          Text(
            text = "$baseUrl\n${loadError ?: ""}",
            color = Color(0xFFA3A3A3),
            fontSize = 12.sp,
            fontFamily = FontFamily.Monospace
          )
          Spacer(modifier = Modifier.height(20.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Button(
              onClick = {
                loadError = null
                currentWv?.reload()
              },
              colors = ButtonDefaults.buttonColors(containerColor = BrandYellow, contentColor = BrandBlack),
              shape = RoundedCornerShape(12.dp)
            ) {
              Text("Retry", fontWeight = FontWeight.Bold)
            }
            OutlinedButton(
              onClick = onOpenSettings,
              shape = RoundedCornerShape(12.dp)
            ) {
              Text("Change URL", color = BrandYellow, fontWeight = FontWeight.Bold)
            }
          }
        }
      } else {
        AndroidView(
          modifier = Modifier.fillMaxSize(),
          factory = { ctx ->
            WebView(ctx).apply {
              setBackgroundColor(android.graphics.Color.parseColor("#0A0A0A"))
              CookieManager.getInstance().setAcceptCookie(true)
              CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

              settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                setGeolocationEnabled(true)
                loadWithOverviewMode = true
                useWideViewPort = true
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                userAgentString = "$userAgentString SevaOnTimeAndroid/${BuildConfig.VERSION_NAME}"
              }

              addJavascriptInterface(SevaJsBridge(), "SevaAndroid")

              webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                  progress = newProgress
                }

                override fun onGeolocationPermissionsShowPrompt(
                  origin: String?,
                  callback: GeolocationPermissions.Callback
                ) {
                  onRequestLocation(origin, callback)
                }
              }

              webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                  val uri = request?.url ?: return false
                  val scheme = uri.scheme?.lowercase() ?: ""
                  if (scheme in setOf("upi", "tel", "mailto", "geo", "intent")) {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                    return true
                  }
                  if (uri.host?.contains("maps.google") == true || uri.host?.contains("goo.gl") == true) {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                    return true
                  }
                  return false
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                  super.onPageFinished(view, url)
                  val token = SevaMessagingService.getSavedFcmToken(this@MainActivity)
                  if (token.isNotBlank()) {
                    pushTokenToWebView(token)
                  }
                }

                override fun onReceivedError(
                  view: WebView?,
                  request: WebResourceRequest?,
                  error: WebResourceError?
                ) {
                  if (request?.isForMainFrame == true) {
                    loadError = error?.description?.toString() ?: "Network error"
                  }
                }
              }

              val startTarget = if (!pendingRoute.isNullOrBlank()) {
                val r = pendingRoute
                onRouteConsumed()
                "${baseUrl.trimEnd('/')}$r"
              } else {
                baseUrl
              }
              loadUrl(startTarget)
              currentWv = this
              onWebViewCreated(this)
            }
          }
        )
      }
    }
  }
}

@Composable
private fun ServerSetupScreen(
  initialUrl: String,
  fcmConfigured: Boolean,
  fcmToken: String,
  onSave: (String) -> Unit,
  onTestNotification: () -> Unit
) {
  var urlInput by remember { mutableStateOf(initialUrl.ifBlank { "https://" }) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(BrandBlack)
      .padding(24.dp),
    verticalArrangement = Arrangement.Center
  ) {
    Box(
      modifier = Modifier
        .border(1.5.dp, BrandYellow, RoundedCornerShape(10.dp))
        .background(BrandSurface, RoundedCornerShape(10.dp))
        .padding(horizontal = 12.dp, vertical = 6.dp)
    ) {
      Text(
        text = "NATIVE ANDROID APP",
        color = BrandYellow,
        fontSize = 11.sp,
        fontWeight = FontWeight.ExtraBold,
        letterSpacing = 1.2.sp
      )
    }

    Spacer(modifier = Modifier.height(16.dp))
    Text(
      text = "SevaOnTime",
      color = Color.White,
      fontSize = 34.sp,
      fontWeight = FontWeight.ExtraBold
    )
    Text(
      text = "Enter your deployed Vercel URL (or local Wi-Fi URL like http://192.168.1.5:3000) to launch your salon app.",
      color = Color(0xFFA3A3A3),
      fontSize = 14.sp,
      modifier = Modifier.padding(top = 6.dp)
    )

    Spacer(modifier = Modifier.height(24.dp))
    OutlinedTextField(
      value = urlInput,
      onValueChange = { urlInput = it },
      label = { Text("App Server URL", color = BrandYellow) },
      placeholder = { Text("https://your-salon.vercel.app", color = Color(0xFF737373)) },
      singleLine = true,
      modifier = Modifier.fillMaxWidth(),
      shape = RoundedCornerShape(14.dp),
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = BrandYellow,
        unfocusedBorderColor = Color(0xFF3F3F46),
        focusedTextColor = Color.White,
        unfocusedTextColor = Color.White,
        cursorColor = BrandYellow,
        focusedContainerColor = BrandSurface,
        unfocusedContainerColor = BrandSurface
      )
    )

    Spacer(modifier = Modifier.height(14.dp))
    Button(
      onClick = { onSave(urlInput) },
      enabled = urlInput.trim().length > 10,
      modifier = Modifier.fillMaxWidth().height(52.dp),
      shape = RoundedCornerShape(14.dp),
      colors = ButtonDefaults.buttonColors(containerColor = BrandYellow, contentColor = BrandBlack)
    ) {
      Text("Launch SevaOnTime", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
    }

    Spacer(modifier = Modifier.height(24.dp))
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .border(1.dp, Color(0xFF27272A), RoundedCornerShape(14.dp))
        .background(BrandSurface, RoundedCornerShape(14.dp))
        .padding(14.dp),
      verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
      Text(
        text = if (fcmConfigured) "Push Status: Firebase Connected ✓" else "Push Status: Local Test Mode (add google-services.json for FCM)",
        color = if (fcmConfigured) BrandYellow else Color(0xFFD4D4D8),
        fontSize = 12.sp,
        fontWeight = FontWeight.Bold
      )
      if (fcmToken.isNotBlank()) {
        Text(
          text = "FCM Token: ${fcmToken.take(28)}...",
          color = Color(0xFFA3A3A3),
          fontSize = 11.sp,
          fontFamily = FontFamily.Monospace
        )
      }
      OutlinedButton(
        onClick = onTestNotification,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(10.dp)
      ) {
        Text("Test Local Push Notification", color = BrandYellow, fontWeight = FontWeight.Bold, fontSize = 12.sp)
      }
    }
  }
}
