package com.x2gym.app

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts

/**
 * X2 GYM on Android: a full-screen window onto the live X2 app (members, and coaches who sign in on the same screen).
 * The pages come from the server each time the app opens, so most updates reach every phone by themselves.
 * The app tells the pages its own version (X2Native.version(), and "X2App/<n>" in the user agent); app-version.json
 * on the server says which versions may still run, and the page shows "Update required" with the download when not.
 */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private val pickFile = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        fileCb?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        fileCb = null
    }

    /** Pages of the X2 app stay inside; anything else (WhatsApp, phone calls, maps, the APK download) opens outside. */
    private fun ours(u: Uri): Boolean =
        u.scheme == "https" && u.host == BuildConfig.APP_HOST && (u.path ?: "").startsWith(BuildConfig.APP_PATH)

    /** Only ordinary links leave the app (web, WhatsApp, phone, maps). An intent: link may only name a package,
     *  never a component inside this or another app, so no page can open a screen it should not. */
    private fun openOutside(u: Uri) {
        try {
            val i = when (u.scheme) {
                "intent" -> Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME).apply {
                    component = null
                    selector = null
                    flags = 0
                }
                "https", "http", "tel", "mailto", "whatsapp", "geo", "market" -> Intent(Intent.ACTION_VIEW, u)
                else -> return
            }
            i.addCategory(Intent.CATEGORY_BROWSABLE)
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(i)
        } catch (e: Exception) {
        }
    }

    private fun startUrl(): String = BuildConfig.START_URL + "?apk=" + BuildConfig.VERSION_CODE + "&t=" + System.currentTimeMillis()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(0xFF050505.toInt())
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            textZoom = 100
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = true
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = userAgentString + " X2App/" + BuildConfig.VERSION_CODE
        }
        web.addJavascriptInterface(Bridge(), "X2Native")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (ours(u)) return false
                openOutside(u)
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) offline()
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            // the payment receipt and the profile photo
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                val type = params.acceptTypes.flatMap { it.split(',') }.map { it.trim() }.firstOrNull { it.contains('/') } ?: "*/*"
                try {
                    pickFile.launch(type)
                } catch (e: Exception) {
                    fileCb?.onReceiveValue(null)
                    fileCb = null
                }
                return true
            }
        }
        web.setDownloadListener { url, _, _, _, _ -> openOutside(Uri.parse(url)) }
        setContentView(web)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) web.goBack() else finish()
            }
        })

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(startUrl())
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    private fun offline() {
        val html = """<!doctype html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;background:#050505;color:#fff;font-family:sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center}
div{padding:28px;max-width:340px}b{display:block;font-size:24px;letter-spacing:.04em;margin-bottom:12px}p{color:#aaa;line-height:1.8;margin:0 0 26px}
button{border:0;border-radius:14px;background:#E10606;color:#fff;font-size:16px;font-weight:700;padding:15px 22px;width:100%}</style></head>
<body><div><b>NO CONNECTION</b><p>مفيش اتصال بالنت. اتأكد إن النت شغال وجرّب تاني.</p><button onclick="X2Native.retry()">Try again</button></div></body></html>"""
        web.loadDataWithBaseURL("https://" + BuildConfig.APP_HOST + BuildConfig.APP_PATH, html, "text/html", "utf-8", null)
    }

    /** What the pages can ask of the app. */
    inner class Bridge {
        @JavascriptInterface
        fun version(): Int = BuildConfig.VERSION_CODE

        @JavascriptInterface
        fun versionName(): String = BuildConfig.VERSION_NAME

        /** The new APK opens in the phone's browser, which downloads it; tapping the file installs it over this one. */
        @JavascriptInterface
        fun download(url: String) {
            val u = Uri.parse(url)
            // only X2's own releases on GitHub
            if (u.scheme != "https" || u.host != "github.com" || !(u.path ?: "").startsWith("/a7madshiref001-ctrl/x2-app/releases/")) return
            runOnUiThread { openOutside(u) }
        }

        @JavascriptInterface
        fun retry() {
            runOnUiThread { web.loadUrl(startUrl()) }
        }
    }
}
