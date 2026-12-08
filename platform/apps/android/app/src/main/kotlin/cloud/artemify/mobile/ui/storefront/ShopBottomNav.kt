package cloud.artemify.mobile.ui.storefront

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsNavManager
import cloud.artemify.mobile.data.NavItemAction
import cloud.artemify.mobile.data.ShopCartManager
import cloud.artemify.mobile.ui.ArtaIcons

@Composable
fun ShopBottomNav(
    activeTab: String,
    onSelectTab: (String) -> Unit,
    onExitShop: () -> Unit,
    onOpenCart: () -> Unit,
    colors: ShopThemeColors,
    modifier: Modifier = Modifier,
) {
    val navItems = CmsNavManager.navItems

    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 12.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(66.dp)
                .shadow(
                    elevation = if (colors.isLight) 12.dp else 6.dp,
                    shape = RoundedCornerShape(26.dp),
                    spotColor = if (colors.isLight) Color(0x22000000) else Color(0x66000000),
                    ambientColor = if (colors.isLight) Color(0x10000000) else Color(0x44000000),
                )
                .clip(RoundedCornerShape(26.dp))
                .background(if (colors.isLight) Color(0xFFFFFFFF) else colors.surface)
                .border(1.dp, colors.border, RoundedCornerShape(26.dp))
                .padding(horizontal = 16.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceAround,
        ) {
            navItems.take(3).forEachIndexed { index, item ->
                val isExit = item.action == NavItemAction.EXIT || index == 0
                val isSelected = when (item.action) {
                    NavItemAction.HOME -> activeTab == "home"
                    NavItemAction.SEARCH -> activeTab == "search"
                    NavItemAction.ABOUT -> activeTab == "about"
                    NavItemAction.BAG -> activeTab == "bag"
                    else -> false
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(14.dp))
                        .clickable {
                            when {
                                isExit -> onExitShop()
                                item.action == NavItemAction.BAG -> onOpenCart()
                                item.action == NavItemAction.HOME -> onSelectTab("home")
                                item.action == NavItemAction.SEARCH -> onSelectTab("search")
                                item.action == NavItemAction.ABOUT -> onSelectTab("about")
                                else -> onSelectTab("home")
                            }
                        }
                        .padding(horizontal = 14.dp, vertical = 2.dp),
                ) {
                    Box(
                        modifier = Modifier.size(24.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        when {
                            isExit -> {
                                Icon(
                                    imageVector = ArtaIcons.arrowLeft,
                                    contentDescription = "Exit",
                                    tint = colors.textPrimary,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                            item.action == NavItemAction.HOME -> {
                                Icon(
                                    imageVector = if (isSelected) ArtaIcons.homeFill else ArtaIcons.home,
                                    contentDescription = item.label,
                                    tint = if (isSelected) colors.textPrimary else colors.textSecondary,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                            item.action == NavItemAction.SEARCH -> {
                                Icon(
                                    imageVector = ArtaIcons.search,
                                    contentDescription = item.label,
                                    tint = if (isSelected) colors.textPrimary else colors.textSecondary,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                            item.action == NavItemAction.BAG -> {
                                Icon(
                                    imageVector = ArtaIcons.bookmark,
                                    contentDescription = item.label,
                                    tint = if (isSelected) colors.textPrimary else colors.textSecondary,
                                    modifier = Modifier.size(19.dp),
                                )
                                if (ShopCartManager.totalCount > 0) {
                                    Box(
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .size(8.dp)
                                            .clip(CircleShape)
                                            .background(colors.accent),
                                    )
                                }
                            }
                            else -> {
                                Icon(
                                    imageVector = ArtaIcons.store,
                                    contentDescription = item.label,
                                    tint = if (isSelected) colors.textPrimary else colors.textSecondary,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(3.dp))

                    Text(
                        text = if (isExit) "Exit" else item.label,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected || isExit) FontWeight.SemiBold else FontWeight.Medium,
                        color = if (isSelected) colors.textPrimary else colors.textSecondary,
                        maxLines = 1,
                    )
                }
            }
        }
    }
}
