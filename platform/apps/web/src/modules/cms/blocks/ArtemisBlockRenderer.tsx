import React, { FC } from "react";
import { useTranslations } from "next-intl";

// Assuming we have a dynamic component mapping strategy or we map known plugins
// In a full implementation, you might dynamically import plugins here
// or have a specific registry for Artemis Frontend Plugins.
// For MVP, we'll demonstrate rendering dynamic data or a placeholder.

interface PluginInstance {
    id: string;
    pluginId: string;
    config: Record<string, unknown>;
    manifest: {
        displayName?: string;
        description?: string;
        name: string;
        version: string;
    };
}

interface ArtemisBlockRendererProps {
    id: string;
    project_id: string;
    artemisPlugins?: PluginInstance[];
    onAddToCart?: (productId: string, quantity?: number) => void;
    [key: string]: unknown;
}

const ArtemisPreviewComponent: FC<{ plugin: PluginInstance }> = ({ plugin }) => {
    const t = useTranslations();
    return (
        <div className="border border-purple-500 bg-purple-50 p-6 rounded-lg my-4 relative shadow-sm">
            <div className="absolute top-0 right-0 bg-purple-500 text-white text-xs px-2 py-1 rounded-bl-lg rounded-tr-lg font-bold">
                {t('common.artemisPlugin')} ⚡
            </div>
            <h3 className="text-lg font-semibold text-purple-800">
                {plugin.manifest.displayName || plugin.manifest.name} <span className="text-sm font-normal text-purple-600">(v{plugin.manifest.version})</span>
            </h3>
            <p className="text-gray-600 mt-2 text-sm">
                {plugin.manifest.description}
            </p>

            {plugin.config && Object.keys(plugin.config).length > 0 && (
                <div className="mt-4 p-3 bg-white rounded border border-purple-100 text-xs text-gray-500 font-mono overflow-auto">
                    <strong>{t('common.config')}</strong>
                    <pre className="mt-1">{JSON.stringify(plugin.config, null, 2)}</pre>
                </div>
            )}

            {/* 
        This is where the actual dynamic rendering would happen in the future:
        e.g. const Component = ArtemisFrontendRegistry[plugin.manifest.name];
        return <Component config={plugin.config} />
      */}
        </div>
    );
};

const ArtemisBlockRenderer: FC<ArtemisBlockRendererProps> = ({
    project_id,
    artemisPlugins = [],
}) => {
    if (!artemisPlugins || artemisPlugins.length === 0) {
        // If no plugins or gracefully failed, render nothing (invisible fallback)
        return null;
    }

    return (
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" data-artemis-project={project_id}>
            {/* 
        The renderer loops through all variants delivered by the Artemis API.
        Since Artemis API already executed the A/B test logic during layout fetch,
        we just render what was returned.
      */}
            {artemisPlugins.map((plugin) => (
                <ArtemisPreviewComponent key={plugin.id} plugin={plugin} />
            ))}
        </section>
    );
};

export default ArtemisBlockRenderer;
