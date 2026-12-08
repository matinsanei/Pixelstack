package cloud.artemify.mobile.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.serialization.Serializable

enum class NavItemAction(val label: String) {
    EXIT("Exit Shop / Back to Artemify"),
    HOME("Storefront Home"),
    SEARCH("Search Products"),
    BAG("Shopping Bag"),
    ABOUT("About & Bio"),
}

@Serializable
data class CmsNavItem(
    val id: String,
    val label: String,
    val action: NavItemAction,
    val targetSlug: String = "",
)

object CmsNavManager {
    var navItems by mutableStateOf(
        listOf(
            CmsNavItem(
                id = "nav-exit",
                label = "Artemify",
                action = NavItemAction.EXIT,
            ),
            CmsNavItem(
                id = "nav-home",
                label = "Store",
                action = NavItemAction.HOME,
                targetSlug = "home",
            ),
            CmsNavItem(
                id = "nav-search",
                label = "Search",
                action = NavItemAction.SEARCH,
                targetSlug = "search",
            ),
        ),
    )

    fun updateNavItem(index: Int, label: String, action: NavItemAction, targetSlug: String = "") {
        if (index !in navItems.indices) return
        val mutable = navItems.toMutableList()
        mutable[index] = mutable[index].copy(label = label.trim(), action = action, targetSlug = targetSlug.trim())
        navItems = mutable
    }

    fun resetToDefault() {
        navItems = listOf(
            CmsNavItem("nav-exit", "Artemify", NavItemAction.EXIT),
            CmsNavItem("nav-home", "Store", NavItemAction.HOME, "home"),
            CmsNavItem("nav-search", "Search", NavItemAction.SEARCH, "search"),
        )
    }
}
