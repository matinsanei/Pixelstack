package cloud.artemify.mobile.ui.cms

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsNavItem
import cloud.artemify.mobile.data.CmsNavManager
import cloud.artemify.mobile.data.NavItemAction
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.store.onboarding.LuxuryInputField
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@Composable
fun CmsNavManagerTab(modifier: Modifier = Modifier) {
    val colors = rememberShopColors()
    val navItems = CmsNavManager.navItems

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column {
                Text(
                    text = "MOBILE BOTTOM NAVIGATION",
                    style = ArtaTypography.labelSmall.copy(
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                    ),
                    color = colors.textSecondary,
                )
                Text(
                    text = "Manage In-Shop Navigation",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = colors.textPrimary,
                )
            }

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                    .clickable { CmsNavManager.resetToDefault() }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            ) {
                Text("Reset Defaults", fontSize = 11.sp, color = colors.textSecondary)
            }
        }

        Spacer(Modifier.height(16.dp))

        // Slots Editor with Up/Down Reordering
        LazyColumn(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            itemsIndexed(navItems) { index, item ->
                NavSlotCard(
                    index = index,
                    total = navItems.size,
                    item = item,
                    colors = colors,
                    onMoveUp = {
                        if (index > 0) {
                            val list = navItems.toMutableList()
                            val el = list.removeAt(index)
                            list.add(index - 1, el)
                            CmsNavManager.navItems = list
                        }
                    },
                    onMoveDown = {
                        if (index < navItems.size - 1) {
                            val list = navItems.toMutableList()
                            val el = list.removeAt(index)
                            list.add(index + 1, el)
                            CmsNavManager.navItems = list
                        }
                    },
                )
            }
        }
    }
}

@Composable
private fun NavSlotCard(
    index: Int,
    total: Int,
    item: CmsNavItem,
    colors: ShopThemeColors,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
) {
    var label by remember(item.label) { mutableStateOf(item.label) }
    var action by remember(item.action) { mutableStateOf(item.action) }
    var showActionMenu by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(12.dp))
            .padding(14.dp),
    ) {
        Column {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    // Reorder arrows
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                            .clickable(enabled = index > 0) { onMoveUp() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("▲", fontSize = 10.sp, color = if (index > 0) colors.textPrimary else colors.textSecondary.copy(alpha = 0.35f))
                    }
                    Spacer(Modifier.width(4.dp))
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                            .clickable(enabled = index < total - 1) { onMoveDown() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("▼", fontSize = 10.sp, color = if (index < total - 1) colors.textPrimary else colors.textSecondary.copy(alpha = 0.35f))
                    }

                    Spacer(Modifier.width(10.dp))

                    Text(
                        text = "SLOT 0${index + 1}",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                        ),
                        color = colors.textSecondary,
                    )
                }

                Box {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                            .clickable { showActionMenu = true }
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                    ) {
                        Text(action.name, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
                    }

                    DropdownMenu(
                        expanded = showActionMenu,
                        onDismissRequest = { showActionMenu = false },
                        modifier = Modifier.background(colors.surface),
                    ) {
                        NavItemAction.values().forEach { act ->
                            DropdownMenuItem(
                                text = { Text(act.label, fontSize = 12.sp, color = colors.textPrimary) },
                                onClick = {
                                    action = act
                                    CmsNavManager.updateNavItem(index, label, act)
                                    showActionMenu = false
                                },
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            LuxuryInputField(
                label = "DISPLAY BUTTON LABEL",
                value = label,
                onValueChange = {
                    label = it
                    CmsNavManager.updateNavItem(index, it, action)
                },
                placeholder = "Button label...",
            )
        }
    }
}
