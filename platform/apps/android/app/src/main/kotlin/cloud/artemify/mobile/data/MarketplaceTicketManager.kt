package cloud.artemify.mobile.data

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

@Serializable
data class MarketplaceTicketData(
    val id: String? = null,
    val userId: String? = null,
    val shopName: String,
    val category: String,
    val phone: String,
    val goal: String,
    val bio: String = "",
    val submittedAt: String,
    val status: String = "open", // open, in_progress, resolved, closed
)

@Serializable
data class TicketComment(
    val id: String,
    val ticketId: String,
    val authorId: String? = null,
    val authorName: String? = null,
    val content: String,
    val isInternal: Boolean = false,
    val createdAt: String? = null,
)

object MarketplaceTicketManager {
    private const val TAG = "MarketplaceTicketMgr"
    private const val PREFS_NAME = "artemify_marketplace_tickets"
    private const val KEY_PREFIX = "ticket_app_"
    private const val TICKETS_ENDPOINT = "https://api.artemify.cloud/api/tickets"

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    private fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getApplication(context: Context, username: String): MarketplaceTicketData? {
        val raw = prefs(context).getString(KEY_PREFIX + username.lowercase().trim(), null) ?: return null
        return runCatching { json.decodeFromString<MarketplaceTicketData>(raw) }.getOrNull()
    }

    fun hasPending(context: Context, username: String): Boolean {
        val app = getApplication(context, username)
        return app != null && app.status.lowercase() !in listOf("closed", "rejected")
    }

    fun cancelApplication(context: Context, username: String) {
        prefs(context).edit().remove(KEY_PREFIX + username.lowercase().trim()).apply()
    }

    suspend fun fetchExistingApplication(context: Context, username: String): MarketplaceTicketData? =
        withContext(Dispatchers.IO) {
            val localApp = getApplication(context, username)
            try {
                val url = "$TICKETS_ENDPOINT?category=marketplace_application&limit=10"
                val request = Request.Builder().url(url).get().build()
                AppGraph.api.http.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        Log.w(TAG, "GET /api/tickets status ${response.code}")
                        return@withContext localApp
                    }
                    val bodyText = response.body?.string().orEmpty()
                    val root = JSONObject(bodyText)
                    val dataArr = root.optJSONArray("data") ?: return@withContext localApp

                    for (i in 0 until dataArr.length()) {
                        val item = dataArr.optJSONObject(i) ?: continue
                        val rawStatus = item.optString("status", "open").lowercase().trim()
                        val meta = item.optJSONObject("metadata")
                        val ticketId = item.optString("id")
                        val creatorUserId = item.optString("userId").takeIf { it.isNotBlank() }
                        val shopName = meta?.optString("shopName")?.takeIf { it.isNotBlank() }
                            ?: item.optString("subject").removePrefix("Marketplace Vendor Application: ").trim()
                        val category = meta?.optString("category")?.takeIf { it.isNotBlank() } ?: "General"
                        val phone = meta?.optString("phone").orEmpty()
                        val goal = meta?.optString("goal")?.takeIf { it.isNotBlank() }
                            ?: item.optString("description")
                        val bio = meta?.optString("bio").orEmpty()
                        val createdAt = item.optString("createdAt").ifBlank {
                            java.time.Instant.now().toString()
                        }

                        val appData = MarketplaceTicketData(
                            id = ticketId,
                            userId = creatorUserId ?: localApp?.userId,
                            shopName = shopName,
                            category = category,
                            phone = phone,
                            goal = goal,
                            bio = bio,
                            submittedAt = createdAt,
                            status = rawStatus,
                        )

                        // Update local cache
                        val serialized = json.encodeToString(appData)
                        prefs(context).edit().putString(KEY_PREFIX + username.lowercase().trim(), serialized).apply()
                        return@withContext appData
                    }
                }
                localApp
            } catch (err: Exception) {
                Log.w(TAG, "Error fetching tickets from server: ${err.message}")
                localApp
            }
        }

    suspend fun fetchTicketComments(ticketId: String): List<TicketComment> =
        withContext(Dispatchers.IO) {
            try {
                val url = "$TICKETS_ENDPOINT/$ticketId/comments"
                val request = Request.Builder().url(url).get().build()
                AppGraph.api.http.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        Log.w(TAG, "GET $url status ${response.code}")
                        return@withContext emptyList()
                    }
                    val bodyText = response.body?.string().orEmpty()
                    val root = JSONObject(bodyText)
                    val dataArr = root.optJSONArray("data") ?: return@withContext emptyList()
                    val result = mutableListOf<TicketComment>()
                    for (i in 0 until dataArr.length()) {
                        val item = dataArr.optJSONObject(i) ?: continue
                        // Include all comments (both staff and user, without dropping isInternal)
                        result.add(
                            TicketComment(
                                id = item.optString("id"),
                                ticketId = item.optString("ticketId"),
                                authorId = item.optString("authorId").takeIf { it.isNotBlank() },
                                authorName = item.optString("authorName").takeIf { it.isNotBlank() },
                                content = item.optString("content"),
                                isInternal = item.optBoolean("isInternal", false),
                                createdAt = item.optString("createdAt"),
                            ),
                        )
                    }
                    result
                }
            } catch (err: Exception) {
                Log.e(TAG, "Error fetching ticket comments", err)
                emptyList()
            }
        }

    suspend fun sendTicketComment(ticketId: String, content: String): Result<TicketComment> =
        withContext(Dispatchers.IO) {
            try {
                val url = "$TICKETS_ENDPOINT/$ticketId/comments"
                val payload = JSONObject().apply {
                    put("content", content.trim())
                }
                val reqBody = payload.toString().toRequestBody("application/json".toMediaType())
                val request = Request.Builder().url(url).post(reqBody).build()
                AppGraph.api.http.newCall(request).execute().use { response ->
                    val bodyText = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        return@withContext Result.failure(Exception("HTTP ${response.code}: $bodyText"))
                    }
                    val root = JSONObject(bodyText)
                    val dataObj = root.optJSONObject("data")
                        ?: return@withContext Result.failure(Exception("Invalid payload"))
                    val comment = TicketComment(
                        id = dataObj.optString("id"),
                        ticketId = dataObj.optString("ticketId"),
                        authorId = dataObj.optString("authorId").takeIf { it.isNotBlank() },
                        authorName = dataObj.optString("authorName").takeIf { it.isNotBlank() },
                        content = dataObj.optString("content"),
                        isInternal = dataObj.optBoolean("isInternal", false),
                        createdAt = dataObj.optString("createdAt"),
                    )
                    Result.success(comment)
                }
            } catch (err: Exception) {
                Log.e(TAG, "Error sending ticket comment", err)
                Result.failure(err)
            }
        }

    suspend fun submitApplication(
        context: Context,
        username: String,
        shopName: String,
        category: String,
        phone: String,
        goal: String,
        bio: String,
    ): Result<MarketplaceTicketData> = withContext(Dispatchers.IO) {
        try {
            val now = java.time.Instant.now().toString()
            val cleanShopName = shopName.trim()
            val cleanCategory = category.trim()
            val cleanPhone = phone.trim()
            val cleanGoal = goal.trim()
            val cleanBio = bio.trim()

            val ticketDescription = buildString {
                appendLine("Marketplace Vendor Application")
                appendLine("Applicant: @${username.trim()}")
                appendLine("Store Name: $cleanShopName")
                appendLine("Category: $cleanCategory")
                appendLine("Contact Phone: $cleanPhone")
                appendLine("Sales Goal: $cleanGoal")
                if (cleanBio.isNotBlank()) {
                    appendLine("Portfolio / Notes: $cleanBio")
                }
                appendLine("Submitted At: $now")
            }

            // Real backend payload for POST /api/tickets (CreateTicketSchema)
            val jsonPayload = JSONObject().apply {
                put("subject", "Marketplace Vendor Application: $cleanShopName")
                put("description", ticketDescription)
                put("priority", "medium")
                put("category", "marketplace_application")
                put(
                    "metadata",
                    JSONObject().apply {
                        put("shopName", cleanShopName)
                        put("category", cleanCategory)
                        put("phone", cleanPhone)
                        put("goal", cleanGoal)
                        put("bio", cleanBio)
                        put("applicant", username.trim())
                        put("source", "android")
                    },
                )
            }

            val requestBody = jsonPayload.toString().toRequestBody("application/json".toMediaType())
            val request = Request.Builder()
                .url(TICKETS_ENDPOINT)
                .post(requestBody)
                .build()

            var createdTicketId: String? = null
            var creatorUserId: String? = null

            runCatching {
                AppGraph.api.http.newCall(request).execute().use { response ->
                    val respBody = response.body?.string().orEmpty()
                    Log.i(TAG, "POST /api/tickets [${response.code}] response: $respBody")
                    if (response.isSuccessful) {
                        val resObj = runCatching { JSONObject(respBody) }.getOrNull()
                        val dataObj = resObj?.optJSONObject("data")
                        createdTicketId = dataObj?.optString("id")
                        creatorUserId = dataObj?.optString("userId")
                    } else {
                        Log.e(TAG, "POST /api/tickets failed with HTTP ${response.code}: $respBody")
                    }
                }
            }.onFailure { err ->
                Log.e(TAG, "Network exception calling POST /api/tickets", err)
            }

            val data = MarketplaceTicketData(
                id = createdTicketId,
                userId = creatorUserId,
                shopName = cleanShopName,
                category = cleanCategory,
                phone = cleanPhone,
                goal = cleanGoal,
                bio = cleanBio,
                submittedAt = now,
                status = "open",
            )

            // 1. Auxiliary Support DM fallback for instant notification
            runCatching {
                AppGraph.api.sendDm("support", ticketDescription)
            }

            // 2. Auxiliary GraphQL vendor registration
            runCatching {
                val cleanSlug = cleanShopName.lowercase()
                    .replace(Regex("[^a-z0-9]+"), "-")
                    .trim('-')
                    .ifBlank { "shop-" + username.lowercase().trim() }
                MarketplaceGraphQLClient.registerVendor(
                    name = cleanShopName,
                    slug = cleanSlug,
                    bio = cleanGoal,
                )
            }

            // 3. Persist application locally so duplicate submissions are blocked
            val serialized = json.encodeToString(data)
            prefs(context).edit().putString(KEY_PREFIX + username.lowercase().trim(), serialized).apply()

            Result.success(data)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to submit marketplace application", e)
            Result.failure(e)
        }
    }
}
