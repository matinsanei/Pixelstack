/**
 * Shader Presets - Ready-to-use shader examples
 */

export const shaderPresets = [
    {
        id: 'simple-uv',
        name: 'Simple UV',
        description: 'Basic UV coordinates as color',
        nodes: [
            {
                id: 'uv-1',
                type: 'uv',
                position: { x: 100, y: 100 },
                data: {
                    label: 'UV',
                    category: 'input',
                    inputs: [],
                    outputs: [{ name: 'uv', type: 'vec2' }],
                },
            },
            {
                id: 'output-1',
                type: 'output',
                position: { x: 400, y: 100 },
                data: {
                    label: 'Output',
                    category: 'output',
                    inputs: [{ name: 'color', type: 'vec4' }],
                    outputs: [],
                },
            },
        ],
        edges: [],
    },
    {
        id: 'animated-gradient',
        name: 'Animated Gradient',
        description: 'Time-based color animation',
        nodes: [
            {
                id: 'time-1',
                type: 'time',
                position: { x: 100, y: 100 },
                data: {
                    label: 'Time',
                    category: 'input',
                    inputs: [],
                    outputs: [{ name: 'time', type: 'float' }],
                },
            },
            {
                id: 'sin-1',
                type: 'sin',
                position: { x: 300, y: 100 },
                data: {
                    label: 'Sin',
                    category: 'math',
                    inputs: [{ name: 'value', type: 'float' }],
                    outputs: [{ name: 'result', type: 'float' }],
                },
            },
            {
                id: 'output-1',
                type: 'output',
                position: { x: 500, y: 100 },
                data: {
                    label: 'Output',
                    category: 'output',
                    inputs: [{ name: 'color', type: 'vec4' }],
                    outputs: [],
                },
            },
        ],
        edges: [
            {
                id: 'e1',
                source: 'time-1',
                target: 'sin-1',
                sourceHandle: 'time',
                targetHandle: 'value',
            },
        ],
    },
    {
        id: 'color-mix',
        name: 'Color Mix',
        description: 'Mix two colors together',
        nodes: [
            {
                id: 'color-1',
                type: 'color',
                position: { x: 100, y: 80 },
                data: {
                    label: 'Color 1',
                    category: 'input',
                    inputs: [],
                    outputs: [{ name: 'color', type: 'vec4' }],
                    properties: { r: 1, g: 0, b: 0, a: 1 },
                },
            },
            {
                id: 'color-2',
                type: 'color',
                position: { x: 100, y: 200 },
                data: {
                    label: 'Color 2',
                    category: 'input',
                    inputs: [],
                    outputs: [{ name: 'color', type: 'vec4' }],
                    properties: { r: 0, g: 0, b: 1, a: 1 },
                },
            },
            {
                id: 'output-1',
                type: 'output',
                position: { x: 400, y: 140 },
                data: {
                    label: 'Output',
                    category: 'output',
                    inputs: [{ name: 'color', type: 'vec4' }],
                    outputs: [],
                },
            },
        ],
        edges: [],
    },
];

export default shaderPresets;
