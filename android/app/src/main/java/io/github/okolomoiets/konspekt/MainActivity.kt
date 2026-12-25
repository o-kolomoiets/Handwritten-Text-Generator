package io.github.okolomoiets.konspekt

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.util.Log
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowInsets
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import java.io.ByteArrayInputStream
import java.io.OutputStream
import org.json.JSONArray
import org.json.JSONObject

/**
 * Оболочка для той же страницы, что на сайте. Она лежит внутри приложения, интернет не нужен и не разрешён.
 * Родной код делает только то, чего страница не умеет: сохраняет файлы, принимает «Поделиться» и слушает кнопку «Назад».
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pick: ValueCallback<Array<Uri>>? = null
    @Volatile private var inbox = "" // то, чем поделились из другого приложения; страница заберёт сама

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        web = WebView(this)
        val root = FrameLayout(this)
        root.setBackgroundColor(getColor(R.color.field))
        root.addView(web, MATCH_PARENT, MATCH_PARENT)
        setContentView(root)
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener { v, i ->
            val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsets.CONSUMED
        }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.addJavascriptInterface(Bridge(), "KonspektAndroid")
        web.webViewClient = Pages()
        web.webChromeClient = Chrome()
        take(intent)
        // эмулятор не тянет WebGL, поэтому проверка просит рисовать процессором
        web.loadUrl("https://$HOST/" + if (BuildConfig.DEBUG && intent.getBooleanExtra("cpu", false)) "?cpu" else "")
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        take(i)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = web.evaluateJavascript("window.konspektBack ? konspektBack() : false") { if (it != "true") moveTaskToBack(true) }

    /* ── страница и ссылки ── */
    private inner class Pages : WebViewClient() {
        override fun shouldInterceptRequest(v: WebView, q: WebResourceRequest): WebResourceResponse? {
            if (q.url.host == HOST && (q.url.path == "/" || q.url.path == "/index.html")) return WebResourceResponse("text/html", "utf-8", assets.open("index.html"))
            return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }

        override fun shouldOverrideUrlLoading(v: WebView, q: WebResourceRequest): Boolean {
            if (q.url.host == HOST) return false
            try { startActivity(Intent(Intent.ACTION_VIEW, q.url)) } catch (e: ActivityNotFoundException) { Log.w(TAG, "нечем открыть ссылку") }
            return true
        }

        // если системе не хватило памяти, страница поднимется заново: конспекты сохранены
        override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(v: WebView, back: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            pick?.onReceiveValue(null)
            pick = back
            val only = p.acceptTypes.filter(String::isNotBlank).let { t -> t.isNotEmpty() && t.all { it.startsWith("image/") } }
            val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(if (only) "image/*" else "*/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
            return try {
                @Suppress("DEPRECATION") startActivityForResult(i, PICK)
                true
            } catch (e: ActivityNotFoundException) {
                pick = null
                false
            }
        }

        override fun onConsoleMessage(m: ConsoleMessage): Boolean {
            Log.i(TAG, "${m.messageLevel()} ${m.message()} (${m.lineNumber()})")
            return true
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code != PICK) return
        val many = data?.clipData
        val list = if (result != RESULT_OK) null else if (many != null) Array(many.itemCount) { many.getItemAt(it).uri } else data?.data?.let { arrayOf(it) }
        pick?.onReceiveValue(list)
        pick = null
    }

    /* ── «Поделиться» и «Открыть с помощью» ── */
    @Suppress("DEPRECATION")
    private fun take(i: Intent?) {
        val files = when (i?.action) {
            Intent.ACTION_VIEW -> listOfNotNull(i.data)
            Intent.ACTION_SEND -> listOfNotNull(i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
            Intent.ACTION_SEND_MULTIPLE -> i.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
            else -> return
        }
        val text = i.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
        val title = i.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty()
        Thread {
            var left = 40_000_000
            val list = JSONArray()
            for (u in files) try {
                val b = contentResolver.openInputStream(u)?.use { it.readBytes() } ?: continue
                left -= b.size
                if (left > 0) list.put(JSONObject().put("name", nameOf(u)).put("type", contentResolver.getType(u).orEmpty()).put("data", Base64.encodeToString(b, Base64.NO_WRAP)))
            } catch (e: Exception) {
                Log.w(TAG, "файл не прочитан", e)
            }
            inbox = JSONObject().put("title", title).put("text", text).put("files", list).toString()
            runOnUiThread { web.evaluateJavascript("window.konspektShared && konspektShared()", null) }
        }.start()
    }

    private fun nameOf(u: Uri): String {
        contentResolver.query(u, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0)?.let { n -> return n } }
        return u.lastPathSegment ?: "файл"
    }

    /* ── то, что страница просит у телефона ── */
    @Suppress("unused")
    private inner class Bridge {
        private var out: OutputStream? = null
        private var uri: Uri? = null

        /** Начать файл: картинки видны в галерее, остальное лежит в «Загрузках». */
        @JavascriptInterface
        fun begin(name: String, mime: String): Boolean = try {
            cancel()
            val pic = mime.startsWith("image/")
            val v = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, if (pic) "Pictures/Конспект" else "Download/Конспект")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            uri = contentResolver.insert(if (pic) MediaStore.Images.Media.EXTERNAL_CONTENT_URI else MediaStore.Downloads.EXTERNAL_CONTENT_URI, v)
            out = contentResolver.openOutputStream(uri!!)
            true
        } catch (e: Exception) {
            Log.e(TAG, "файл не создан", e)
            false
        }

        @JavascriptInterface
        fun chunk(data: String): Boolean = try {
            out!!.write(Base64.decode(data, Base64.DEFAULT))
            true
        } catch (e: Exception) {
            Log.e(TAG, "файл не дописан", e)
            cancel()
            false
        }

        @JavascriptInterface
        fun end(): Boolean = try {
            out!!.close()
            contentResolver.update(uri!!, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
            out = null
            true
        } catch (e: Exception) {
            cancel()
            false
        }

        @JavascriptInterface
        fun cancel() {
            val o = out ?: return
            out = null
            runCatching { o.close() }
            uri?.let { runCatching { contentResolver.delete(it, null, null) } }
        }

        /** Отправить последний сохранённый файл: в мессенджер, на печать, в почту. */
        @JavascriptInterface
        fun share() {
            val u = uri ?: return
            val i = Intent(Intent.ACTION_SEND).setType(contentResolver.getType(u) ?: "*/*").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            runOnUiThread { startActivity(Intent.createChooser(i, null)) }
        }

        @JavascriptInterface
        fun take(): String {
            val s = inbox
            inbox = ""
            return s
        }
    }

    private companion object {
        const val HOST = "appassets.androidplatform.net" // этот адрес отведён под страницы внутри приложений
        const val TAG = "konspekt"
        const val PICK = 1
    }
}
