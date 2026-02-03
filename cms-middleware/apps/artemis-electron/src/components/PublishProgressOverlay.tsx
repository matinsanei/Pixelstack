/**
 * PublishProgressOverlay Component
 * Shows build progress with stages and warnings during publishing
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Loader2, CheckCircle2, XCircle, AlertTriangle,
  Code2, HardDrive, Database, Zap, Sparkles 
} from 'lucide-react';

interface PublishStatus {
  isPublishing: boolean;
  progress: number;
  stage: 'idle' | 'codegen' | 'disk-write' | 'registry' | 'hmr' | 'complete' | 'error';
  message: string;
  warnings: string[];
  errors: string[];
}

interface PublishProgressOverlayProps {
  status: PublishStatus;
  onClose?: () => void;
}

const stageIcons = {
  idle: Sparkles,
  codegen: Code2,
  'disk-write': HardDrive,
  registry: Database,
  hmr: Zap,
  complete: CheckCircle2,
  error: XCircle,
};

const stageLabels = {
  idle: 'Preparing...',
  codegen: 'Generating Code',
  'disk-write': 'Writing to Disk',
  registry: 'Updating Registry',
  hmr: 'Broadcasting HMR',
  complete: 'Complete!',
  error: 'Build Failed',
};

export const PublishProgressOverlay: React.FC<PublishProgressOverlayProps> = ({
  status,
  onClose,
}) => {
  const Icon = stageIcons[status.stage];
  const isError = status.stage === 'error';
  const isComplete = status.stage === 'complete';
  const hasWarnings = status.warnings.length > 0;

  return (
    <AnimatePresence>
      {status.isPublishing && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            {/* Header */}
            <div className={`
              px-6 py-4 border-b border-gray-700
              ${isError ? 'bg-red-950/50' : isComplete ? 'bg-green-950/50' : 'bg-blue-950/50'}
            `}>
              <div className="flex items-center gap-3">
                <Icon 
                  className={`
                    w-6 h-6 
                    ${isError ? 'text-red-500' : isComplete ? 'text-green-500' : 'text-blue-500'}
                    ${!isError && !isComplete ? 'animate-pulse' : ''}
                  `}
                />
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    {stageLabels[status.stage]}
                  </h3>
                  <p className="text-sm text-gray-400">{status.message}</p>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            {!isError && !isComplete && (
              <div className="px-6 py-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-400">Progress</span>
                  <span className="text-sm font-mono text-blue-400">{status.progress}%</span>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${status.progress}%` }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    style={{ height: '100%', background: 'linear-gradient(to right, #3b82f6, #22d3ee)' }}
                  />
                </div>
              </div>
            )}

            {/* Stages Timeline */}
            <div className="px-6 py-4 space-y-2">
              {['codegen', 'disk-write', 'registry', 'hmr'].map((stageKey, index) => {
                const stageName = stageLabels[stageKey as keyof typeof stageLabels];
                const StageIcon = stageIcons[stageKey as keyof typeof stageIcons];
                const isCurrent = status.stage === stageKey;
                const isPast = ['codegen', 'disk-write', 'registry', 'hmr'].indexOf(status.stage) > index;
                const isActive = isCurrent || isPast;

                return (
                  <motion.div
                    key={stageKey}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <div className={`
                      flex items-center gap-3 p-3 rounded-lg transition-all
                      ${isCurrent ? 'bg-blue-950/50 border border-blue-800' : ''}
                      ${isPast ? 'bg-green-950/30' : ''}
                    `}>
                    <div className={`
                      w-8 h-8 rounded-full flex items-center justify-center
                      ${isPast ? 'bg-green-500' : isCurrent ? 'bg-blue-500 animate-pulse' : 'bg-gray-700'}
                    `}>
                      {isPast ? (
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      ) : (
                        <StageIcon className={`w-5 h-5 ${isCurrent ? 'text-white' : 'text-gray-500'}`} />
                      )}
                    </div>
                    <span className={`text-sm ${isActive ? 'text-white font-medium' : 'text-gray-500'}`}>
                      {stageName}
                    </span>
                    {isCurrent && (
                      <Loader2 className="ml-auto w-4 h-4 text-blue-500 animate-spin" />
                    )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Warnings */}
            {hasWarnings && (
              <div className="px-6 py-4 bg-yellow-950/20 border-t border-yellow-800/30">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-yellow-500 mb-2">
                      {status.warnings.length} Warning{status.warnings.length > 1 ? 's' : ''}
                    </h4>
                    <ul className="space-y-1 text-sm text-yellow-200">
                      {status.warnings.map((warning, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="text-yellow-500">•</span>
                          <span>{warning}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Errors */}
            {status.errors.length > 0 && (
              <div className="px-6 py-4 bg-red-950/20 border-t border-red-800/30">
                <div className="flex items-start gap-2">
                  <XCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-red-500 mb-2">
                      {status.errors.length} Error{status.errors.length > 1 ? 's' : ''}
                    </h4>
                    <ul className="space-y-1 text-sm text-red-200">
                      {status.errors.map((error, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="text-red-500">•</span>
                          <span>{error}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            {(isComplete || isError) && onClose && (
              <div className="px-6 py-4 border-t border-gray-700">
                <button
                  onClick={onClose}
                  className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                >
                  {isError ? 'Dismiss' : 'Done'}
                </button>
              </div>
            )}
            </div>
          </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PublishProgressOverlay;
