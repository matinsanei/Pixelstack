    /**
     * Inline SVG Icon Library
     *
     * WHY: @phosphor-icons/react was creating a 992 KB (gzipped) chunk that loaded
     * alongside or shortly after the initial page — a 4,987ms execution task on
     * low-end phones like Samsung A10/A32.
     *
     * HOW: Each icon here is a tiny inline SVG React component — no npm package
     * loaded, zero runtime cost, perfect tree-shaking. These are Phosphor-equivalent
     * icons (same visual, same size) drawn as inline SVG paths.
     *
     * Usage: import { ArrowRightCircleIcon } from '@/shared/ui/Icons';
     */

    import React from 'react';

    type IconProps = React.SVGProps<SVGSVGElement> & {
        size?: number;
        weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone';
    };

    const defaultProps = (size = 24): React.SVGProps<SVGSVGElement> => ({
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 256 256',
        fill: 'currentColor',
        'aria-hidden': true,
    });

    // ---------------------------------------------------------------------------
    // Navigation / Arrow Icons
    // ---------------------------------------------------------------------------

    export const ArrowRightCircleIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,109.66-40,40a8,8,0,0,1-11.32-11.32L148.69,136H88a8,8,0,0,1,0-16h60.69L122.34,93.66a8,8,0,0,1,11.32-11.32l40,40A8,8,0,0,1,173.66,133.66Z" />
        </svg>
    );

    export const ArrowLeftCircleIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm21.66,109.66-40,40a8,8,0,0,1-11.32,0l-40-40a8,8,0,0,1,11.32-11.32L107.31,136V88a8,8,0,0,1,16,0v48l37.65-13.66a8,8,0,0,1,11.32,0Z" />
        </svg>
    );

    // Simpler arrow icons for carousels
    export const ChevronLeftIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z" />
        </svg>
    );

    export const ChevronRightIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M181.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L164.69,128,90.34,53.66a8,8,0,0,1,11.32-11.32l80,80A8,8,0,0,1,181.66,133.66Z" />
        </svg>
    );

    export const ChevronUpIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M213.66,165.66a8,8,0,0,1-11.32,0L128,91.31,53.66,165.66a8,8,0,0,1-11.32-11.32l80-80a8,8,0,0,1,11.32,0l80,80A8,8,0,0,1,213.66,165.66Z" />
        </svg>
    );

    export const ChevronDownIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z" />
        </svg>
    );

    export const ArrowUpRightIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z" />
        </svg>
    );

    export const ExternalLinkIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M224,104a8,8,0,0,1-16,0V59.32l-82.34,82.34a8,8,0,0,1-11.32-11.32L196.69,48H152a8,8,0,0,1,0-16h64a8,8,0,0,1,8,8Zm-40,24a8,8,0,0,0-8,8v72H48V80h72a8,8,0,0,0,0-16H48A16,16,0,0,0,32,80V208a16,16,0,0,0,16,16H176a16,16,0,0,0,16-16V136A8,8,0,0,0,184,128Z" />
        </svg>
    );

    // ---------------------------------------------------------------------------
    // UI / Action Icons
    // ---------------------------------------------------------------------------

    export const XIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z" />
        </svg>
    );

    export const ShoppingCartIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M222.14,58.87A8,8,0,0,0,216,56H54.68L49.79,29.14A16,16,0,0,0,34.05,16H16a8,8,0,0,0,0,16H34.05l32.51,168.86A24,24,0,1,0,98.24,208H169.76a24,24,0,1,0,21.68-13.57L188,178.14A8,8,0,0,0,180.2,171H88.5L82.85,144H216a8,8,0,0,0,7.87-9.6l-16-80A8,8,0,0,0,222.14,58.87ZM96,204a8,8,0,1,1-8-8A8,8,0,0,1,96,204Zm88,0a8,8,0,1,1-8-8A8,8,0,0,1,184,204Z" />
        </svg>
    );

    export const EyeIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M247.31,124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57,61.26,162.88,48,128,48S61.43,61.26,36.34,86.35C17.51,105.18,9,124,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208s66.57-13.26,91.66-38.34c18.83-18.83,27.3-37.61,27.65-38.4A8,8,0,0,0,247.31,124.76ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.47,133.47,0,0,1,25,128,133.33,133.33,0,0,1,48.07,97.25C70.33,75.19,97.22,64,128,64s57.67,11.19,79.93,33.25A133.52,133.52,0,0,1,231.05,128C223.84,141.46,192.43,192,128,192Zm0-112a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Z" />
        </svg>
    );

    export const ClockIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z" />
        </svg>
    );

    export const CheckCircleIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M173.66,98.34a8,8,0,0,1,0,11.32l-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35A8,8,0,0,1,173.66,98.34ZM232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z" />
        </svg>
    );

    export const AlertCircleIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M236.8,188.09,149.35,36.22a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM120,104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm8,88a12,12,0,1,1,12-12A12,12,0,0,1,128,192Z" />
        </svg>
    );

    export const ShieldIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M208,40H48A16,16,0,0,0,32,56V120c0,70.76,55.78,103.73,80,112.16,24.22-8.43,80-41.4,80-112.16V56A16,16,0,0,0,208,40Zm0,80c0,60-45.71,89.31-80,97.93C93.71,209.31,48,180,48,120V56H208Z" />
        </svg>
    );

    export const ActivityIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M228,128a8,8,0,0,1-8,8H188.85l-37.6,75.19a8,8,0,0,1-14.37-.71L107.33,95.83,90.34,145.19A8,8,0,0,1,83,152H36a8,8,0,0,1,0-16H77.27L99.66,66.81a8,8,0,0,1,15.21.9l29.55,115.66,30.57-61.14A8,8,0,0,1,182,120h38A8,8,0,0,1,228,128Z" />
        </svg>
    );

    export const EnvelopeIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z" />
        </svg>
    );

    export const UsersIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M164.38,181.1A8,8,0,0,1,156,192H16a8,8,0,0,1-6.38-12.9C17.46,168.57,29.83,160,45.78,155.37a48,48,0,1,1,52.44,0C114.17,160,126.54,168.57,134.38,179.1A8,8,0,0,1,164.38,181.1ZM112,120a32,32,0,1,0-32,32A32,32,0,0,0,112,120Zm110,35.37a48,48,0,1,0-52.44,0c15.95,4.63,28.32,13.2,36.16,23.73A8,8,0,0,0,216,192h24a8,8,0,0,0,6.38-12.9C238.54,168.57,226.17,160,222,155.37ZM176,136a32,32,0,1,1,32-32A32,32,0,0,1,176,136Z" />
        </svg>
    );

    export const GlobeIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.8a140.84,140.84,0,0,1,0,48ZM40,128a87.61,87.61,0,0,1,3.33-24H81.84a157.44,157.44,0,0,0,0,48H43.33A87.61,87.61,0,0,1,40,128ZM154,88H102a115.11,115.11,0,0,1,26-45A115.27,115.27,0,0,1,154,88Zm52.33,0H170.71a142.39,142.39,0,0,0-20.26-45A88.37,88.37,0,0,1,206.37,88ZM105.55,43A142.39,142.39,0,0,0,85.29,88H49.63A88.37,88.37,0,0,1,105.55,43ZM49.63,168H85.29a142.39,142.39,0,0,0,20.26,45A88.37,88.37,0,0,1,49.63,168Zm100.82,45a142.39,142.39,0,0,0,20.26-45h35.66A88.37,88.37,0,0,1,150.45,213Z" />
        </svg>
    );

    export const FileTextIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z" />
        </svg>
    );

    export const StarIcon = ({ size = 24, ...props }: IconProps) => (
        <svg {...defaultProps(size)} {...props}>
            <path d="M234.29,114.85l-45,38.83L203,211a16,16,0,0,1-23.84,17.71L128,198.13,76.84,228.7A16,16,0,0,1,53,211l13.76-57.32-45-38.83A16,16,0,0,1,31.08,86l59-4.76,22.76-55.06a16,16,0,0,1,30.27,0L165.94,81.25l59,4.76a16,16,0,0,1,9.36,28.84Z" />
        </svg>
    );

    // Re-export commonly aliased names for drop-in compatibility
    export const ArrowCircleRightIcon = ArrowRightCircleIcon;
    export const ArrowCircleLeftIcon = ArrowLeftCircleIcon;
    export const CaretLeftIcon = ChevronLeftIcon;
    export const CaretRightIcon = ChevronRightIcon;
    export const CaretUpIcon = ChevronUpIcon;
    export const CaretDownIcon = ChevronDownIcon;
    export const WarningCircleIcon = AlertCircleIcon;
    export const PulseIcon = ActivityIcon;
