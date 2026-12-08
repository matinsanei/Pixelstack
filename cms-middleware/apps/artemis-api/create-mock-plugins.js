// create-mock-plugins.js
const ARTEMIS_URL = 'http://localhost:3002'; // Default Artemis API port
const PROJECT_ID = 'homepage-hero'; // Matching our example

async function run() {
    console.log('--- Starting Mock Plugin Generation for A/B Testing ---');

    try {
        // 1. Register a generic Hero plugin in the registry
        console.log('\\n1. Registering generic-hero-plugin...');
        const registerResponse = await fetch(`${ARTEMIS_URL}/api/plugins/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sourceType: 'local',
                sourceUrl: './local-plugins/hero',
                manifest: {
                    id: 'generic-hero-plugin',
                    name: 'generic-hero-plugin',
                    displayName: 'Generic Hero Section',
                    description: 'A responsive hero section with title, subtitle, and CTA.',
                    version: '1.0.0',
                    author: 'PixelStack',
                    type: 'ui-component',
                    context: 'frontend',
                    main: 'dist/index.js',
                    artemisVersion: '>=0.7.0',
                    tags: ['hero', 'ui'],
                    dependencies: [],
                    configSchema: [],
                    envVariables: []
                }
            })
        });

        const regData = await registerResponse.json();
        if (!registerResponse.ok) {
            throw new Error(regData.error || 'Failed to register plugin');
        }

        console.log('Registered Plugin:', regData.plugin?.manifest?.id);
        const pluginId = regData.plugin?.manifest?.id;

        if (!pluginId) {
            throw new Error('Failed to retrieve pluginId after registration.');
        }

        // 2. Install Variant A (Control)
        console.log('\\n2. Installing Variant A (Control) for project: ' + PROJECT_ID);
        const installA = await fetch(`${ARTEMIS_URL}/api/plugins/install`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                pluginId: pluginId,
                projectId: PROJECT_ID,
                variant: 'A',
                config: {
                    title: 'Welcome to our platform',
                    subtitle: 'The best way to start your day.',
                    ctaText: 'Get Started (Variant A)',
                    bgColor: '#ffffff'
                },
                env: {}
            })
        });
        const dataA = await installA.json();
        console.log('Installed Variant A. Instance ID:', dataA.instance?.id);

        // 3. Install Variant B (Experiment)
        console.log('\\n3. Installing Variant B (Experiment) for project: ' + PROJECT_ID);
        const installB = await fetch(`${ARTEMIS_URL}/api/plugins/install`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                pluginId: pluginId,
                projectId: PROJECT_ID,
                variant: 'B',
                config: {
                    title: 'Supercharge Your Workflow',
                    subtitle: 'Join 10,000+ teams who have transformed their business.',
                    ctaText: 'Start Free Trial (Variant B)',
                    bgColor: '#f3f4f6'
                },
                env: {}
            })
        });
        const dataB = await installB.json();
        console.log('Installed Variant B. Instance ID:', dataB.instance?.id);

        console.log('\\n✅ Mock plugins successfully generated in Artemis!');
        console.log(`You can test this by requesting Strapi for a layout that includes an ArtemisBlock with project_id="${PROJECT_ID}"`);
        console.log(`Add ?visitorId=some_string to your Frontend URL to switch between variants A and B.`);

    } catch (error) {
        if (error.cause && error.cause.code === 'ECONNREFUSED') {
            console.error('\\n❌ Error: Artemis API is not running. Please start the Artemis server on port 3002 before running this script.');
        } else {
            console.error('\\n❌ Error generating mock plugins:', error.message);
        }
    }
}

run();
