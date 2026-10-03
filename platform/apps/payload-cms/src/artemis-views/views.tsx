'use client'

import React from 'react'
import { ArtemisShell } from './shared/ArtemisShell'
import PluginHub from './screens/PluginHub'
import PluginInstaller from './screens/PluginInstaller'
import ComponentVault from './screens/ComponentVault'

// Payload custom-view entries: Artemis panel screens embedded in /admin.
// The Artemis runtime + API stay untouched (standalone app remains as fallback).
export function ArtemisHubView() {
    return (
        <ArtemisShell>
            <PluginHub />
        </ArtemisShell>
    )
}

export function ArtemisInstallView() {
    return (
        <ArtemisShell>
            <PluginInstaller />
        </ArtemisShell>
    )
}

export function ArtemisVaultView() {
    return (
        <ArtemisShell>
            <ComponentVault />
        </ArtemisShell>
    )
}
