'use client'

import React from 'react'
import { AdminVipShell } from './shared/AdminVipShell'
import WhiteLabel from './pages/WhiteLabel'
import Members from './pages/Members'
import Orders from './pages/Orders'
import CommentManagement from './pages/comment-management/index'
import TicketManagement from './pages/ticket-management/index'
import Carts from './pages/carts/index'
import AdminSettings from './pages/admin-settings/index'
import CatalogManagement from './pages/catalog-management/index'
import MediaLibrary from './pages/media-library/index'
import RoleManagement from './pages/role-management/index'
import PrintAgent from './pages/print-agent/index'
import LogisticsManagement from './pages/logistics-management/index'
import InventoryMonitor from './pages/inventory-monitor/index'
import ApiTest from './pages/ApiTest'

const wrap = (node: React.ReactNode) => <AdminVipShell>{node}</AdminVipShell>

// Payload custom-view entries: admin-vip pages embedded in /admin.
// Auth (Custom API token) is handled by AdminVipShell.
export function WhiteLabelView() {
    return wrap(<WhiteLabel />)
}

export function MembersView() {
    return wrap(<Members />)
}

export function OrdersView() {
    return wrap(<Orders />)
}

export function CommentsView() {
    return wrap(<CommentManagement />)
}

export function TicketsView() {
    return wrap(<TicketManagement />)
}

export function CartsView() {
    return wrap(<Carts />)
}

export function SettingsView() {
    return wrap(<AdminSettings />)
}

export function CatalogView() {
    return wrap(<CatalogManagement />)
}

export function MediaView() {
    return wrap(<MediaLibrary />)
}

export function RolesView() {
    return wrap(<RoleManagement />)
}

export function PrintersView() {
    return wrap(<PrintAgent />)
}

export function LogisticsView() {
    return wrap(<LogisticsManagement />)
}

export function InventoryView() {
    return wrap(<InventoryMonitor />)
}

export function ApiTestView() {
    return wrap(<ApiTest />)
}

// Re-exported here (rather than referenced from @/artemis-views/views) so
// Payload's runtime importMap sync resolves them to this module instead of
// guessing a wrong path on every boot.
export { ArtemisHubView, ArtemisInstallView, ArtemisVaultView } from '../artemis-views/views'
