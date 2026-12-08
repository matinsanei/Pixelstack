package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * Metadata for downloadable fonts.
 * No extra TTFs are bundled in the APK to preserve sub-5MB size.
 */
data class FontItem(
    val id: String,
    val name: String,
    val persianName: String,
    val downloadUrl: String,
    val sampleText: String = "Artemify 120 FPS — The quick brown fox",
    val isBuiltIn: Boolean = false,
)

object DynamicFontManager {
    private const val PREFS = "arta_prefs"
    private const val KEY_ACTIVE_FONT = "pref_active_font_id"

    val availableFonts = listOf(
        FontItem(
            id = "arad",
            name = "Arad (Default)",
            persianName = "Arad (System Default)",
            downloadUrl = "",
            sampleText = "Arad: High-speed smooth typography",
            isBuiltIn = true,
        ),
        FontItem(
            id = "vazirmatn",
            name = "Vazirmatn",
            persianName = "Vazirmatn",
            downloadUrl = "https://raw.githubusercontent.com/rastikerdar/vazirmatn/master/fonts/ttf/Vazirmatn-Regular.ttf",
            sampleText = "Vazirmatn: High legibility across Latin & RTL scripts",
        ),
        FontItem(
            id = "shabnam",
            name = "Shabnam",
            persianName = "Shabnam",
            downloadUrl = "https://raw.githubusercontent.com/rastikerdar/shabnam-font/master/dist/Shabnam.ttf",
            sampleText = "Shabnam: Soft and balanced letterforms",
        ),
        FontItem(
            id = "sahel",
            name = "Sahel",
            persianName = "Sahel",
            downloadUrl = "https://raw.githubusercontent.com/rastikerdar/sahel-font/master/dist/Sahel.ttf",
            sampleText = "Sahel: Clean and modern proportions",
        ),
        FontItem(
            id = "samim",
            name = "Samim",
            persianName = "Samim",
            downloadUrl = "https://raw.githubusercontent.com/rastikerdar/samim-font/master/dist/Samim.ttf",
            sampleText = "Samim: Simple, readable, and geometric",
        ),
        FontItem(
            id = "inter",
            name = "Inter",
            persianName = "Inter (Modern Sans)",
            downloadUrl = "https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter-Regular.ttf",
            sampleText = "Inter: Crisp & clean typography",
        ),
    )

    val currentFontFamilyState = mutableStateOf<FontFamily>(AradFont)
    val activeFontIdState = mutableStateOf("arad")
    val downloadProgress = mutableStateOf<Map<String, Float>>(emptyMap())

    fun init(context: Context) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val savedId = prefs.getString(KEY_ACTIVE_FONT, "arad") ?: "arad"
        activeFontIdState.value = savedId
        applyFont(context, savedId)
    }

    private fun getFontsDir(context: Context): File {
        val dir = File(context.filesDir, "custom_fonts")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun isDownloaded(context: Context, fontId: String): Boolean {
        if (fontId == "arad") return true
        val file = File(getFontsDir(context), "$fontId.ttf")
        return file.exists() && file.length() > 1024
    }

    fun applyFont(context: Context, fontId: String) {
        if (fontId == "arad") {
            currentFontFamilyState.value = AradFont
            activeFontIdState.value = "arad"
            return
        }

        val file = File(getFontsDir(context), "$fontId.ttf")
        if (file.exists() && file.length() > 1024) {
            try {
                val family = FontFamily(Font(file, FontWeight.Normal))
                currentFontFamilyState.value = family
                activeFontIdState.value = fontId
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_ACTIVE_FONT, fontId)
                    .apply()
            } catch (_: Exception) {
                currentFontFamilyState.value = AradFont
                activeFontIdState.value = "arad"
            }
        } else {
            currentFontFamilyState.value = AradFont
            activeFontIdState.value = "arad"
        }
    }

    suspend fun downloadFont(
        context: Context,
        font: FontItem,
        onProgress: (Float) -> Unit = {},
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {},
    ) = withContext(Dispatchers.IO) {
        if (font.isBuiltIn || font.downloadUrl.isBlank()) {
            withContext(Dispatchers.Main) {
                applyFont(context, font.id)
                onSuccess()
            }
            return@withContext
        }

        val targetFile = File(getFontsDir(context), "${font.id}.ttf")
        val tempFile = File(getFontsDir(context), "${font.id}.tmp")

        try {
            val url = URL(font.downloadUrl)
            val connection = url.openConnection() as HttpURLConnection
            connection.connectTimeout = 12000
            connection.readTimeout = 20000
            connection.instanceFollowRedirects = true
            connection.connect()

            val responseCode = connection.responseCode
            if (responseCode !in 200..299) {
                throw Exception("HTTP $responseCode from server")
            }

            val totalBytes = connection.contentLength
            val input = connection.inputStream
            val output = FileOutputStream(tempFile)

            val buffer = ByteArray(8192)
            var bytesRead: Int
            var totalRead = 0L

            while (input.read(buffer).also { bytesRead = it } != -1) {
                output.write(buffer, 0, bytesRead)
                totalRead += bytesRead
                if (totalBytes > 0) {
                    val progress = (totalRead.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
                    withContext(Dispatchers.Main) {
                        downloadProgress.value = downloadProgress.value + (font.id to progress)
                        onProgress(progress)
                    }
                }
            }

            output.flush()
            output.close()
            input.close()

            if (tempFile.length() < 1024) {
                tempFile.delete()
                throw Exception("Downloaded file is too small or corrupt")
            }

            if (targetFile.exists()) targetFile.delete()
            tempFile.renameTo(targetFile)

            withContext(Dispatchers.Main) {
                downloadProgress.value = downloadProgress.value - font.id
                applyFont(context, font.id)
                onSuccess()
            }
        } catch (e: Exception) {
            tempFile.delete()
            withContext(Dispatchers.Main) {
                downloadProgress.value = downloadProgress.value - font.id
                onError(e.message ?: "Download failed")
            }
        }
    }

    fun deleteFont(context: Context, fontId: String) {
        if (fontId == "arad") return
        val file = File(getFontsDir(context), "$fontId.ttf")
        if (file.exists()) file.delete()
        if (activeFontIdState.value == fontId) {
            applyFont(context, "arad")
        }
    }
}
