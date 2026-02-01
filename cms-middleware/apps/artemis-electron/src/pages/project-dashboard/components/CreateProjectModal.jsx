import React, { useState } from 'react';
import { 
  X, Folder, Code2, Layout, Palette, Rocket, Settings,
  Check, ChevronRight, Smartphone, Monitor, Tablet
} from 'lucide-react';

const CreateProjectModal = ({ onClose, onCreate }) => {
  const [step, setStep] = useState(1); // 1: Basic Info, 2: Template, 3: Config
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    framework: 'react',
    template: 'blank',
    styling: 'tailwind',
    typescript: true,
    path: ''
  });

  const templates = [
    {
      id: 'blank',
      name: 'Blank Canvas',
      description: 'Start from scratch with an empty project',
      icon: Folder,
      color: 'from-slate-500 to-slate-600'
    },
    {
      id: 'landing',
      name: 'Landing Page',
      description: 'Marketing website template with hero and sections',
      icon: Rocket,
      color: 'from-blue-500 to-blue-600'
    },
    {
      id: 'dashboard',
      name: 'Admin Dashboard',
      description: 'Complete dashboard with charts and tables',
      icon: Layout,
      color: 'from-purple-500 to-purple-600'
    },
    {
      id: 'ecommerce',
      name: 'E-Commerce',
      description: 'Online store with product listings and cart',
      icon: Code2,
      color: 'from-green-500 to-green-600'
    },
    {
      id: 'portfolio',
      name: 'Portfolio',
      description: 'Personal portfolio with projects showcase',
      icon: Palette,
      color: 'from-pink-500 to-pink-600'
    },
    {
      id: 'blog',
      name: 'Blog Platform',
      description: 'Content management system for blogging',
      icon: Monitor,
      color: 'from-orange-500 to-orange-600'
    }
  ];

  const frameworks = [
    { id: 'react', name: 'React', icon: Code2, description: 'Popular UI library by Facebook' },
    { id: 'next', name: 'Next.js', icon: Layout, description: 'React framework with SSR' },
    { id: 'vue', name: 'Vue.js', icon: Palette, description: 'Progressive JavaScript framework' }
  ];

  const stylingOptions = [
    { id: 'tailwind', name: 'Tailwind CSS', description: 'Utility-first CSS framework' },
    { id: 'css', name: 'Plain CSS', description: 'Standard CSS files' },
    { id: 'scss', name: 'SCSS', description: 'Sass preprocessor' }
  ];

  const handleNext = () => {
    if (step < 3) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleCreate = () => {
    // Create new project object
    const newProject = {
      id: Date.now(),
      name: formData.name,
      description: formData.description,
      path: formData.path || `/projects/${formData.name.toLowerCase().replace(/\s+/g, '-')}`,
      framework: formData.framework,
      status: 'active',
      lastModified: new Date(),
      created: new Date(),
      thumbnail: null,
      stats: {
        components: 0,
        pages: 1,
        size: '0 KB'
      },
      tags: [formData.template, formData.framework],
      starred: false,
      team: 1
    };

    onCreate(newProject);
  };

  const canProceed = () => {
    if (step === 1) return formData.name.trim().length > 0;
    if (step === 2) return formData.template;
    return true;
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Create New Project</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Step {step} of 3: {step === 1 ? 'Basic Information' : step === 2 ? 'Choose Template' : 'Configuration'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
          >
            <X className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="px-6 pt-4 shrink-0">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((i) => (
              <React.Fragment key={i}>
                <div className={`flex items-center justify-center w-8 h-8 rounded-full font-semibold text-sm transition-all ${
                  i === step 
                    ? 'bg-blue-600 text-white' 
                    : i < step 
                      ? 'bg-green-600 text-white' 
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}>
                  {i < step ? <Check className="w-4 h-4" /> : i}
                </div>
                {i < 3 && (
                  <div className={`flex-1 h-1 rounded transition-all ${
                    i < step ? 'bg-green-600' : 'bg-slate-200 dark:bg-slate-800'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
          {/* Step 1: Basic Info */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My Awesome Project"
                  className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="A brief description of your project..."
                  rows={3}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Project Location
                </label>
                <input
                  type="text"
                  value={formData.path}
                  onChange={(e) => setFormData({ ...formData, path: e.target.value })}
                  placeholder="/projects/my-awesome-project"
                  className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Leave empty to auto-generate from project name
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Template Selection */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {templates.map((template) => {
                  const Icon = template.icon;
                  return (
                    <button
                      key={template.id}
                      onClick={() => setFormData({ ...formData, template: template.id })}
                      className={`relative p-6 text-left border-2 rounded-xl transition-all ${
                        formData.template === template.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className={`w-12 h-12 bg-gradient-to-br ${template.color} rounded-lg flex items-center justify-center mb-3`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-white mb-1">
                        {template.name}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {template.description}
                      </p>
                      {formData.template === template.id && (
                        <div className="absolute top-3 right-3 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Configuration */}
          {step === 3 && (
            <div className="space-y-6">
              {/* Framework */}
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Framework
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {frameworks.map((fw) => {
                    const Icon = fw.icon;
                    return (
                      <button
                        key={fw.id}
                        onClick={() => setFormData({ ...formData, framework: fw.id })}
                        className={`p-4 text-left border-2 rounded-lg transition-all ${
                          formData.framework === fw.id
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <Icon className={`w-6 h-6 mb-2 ${formData.framework === fw.id ? 'text-blue-600' : 'text-slate-600 dark:text-slate-400'}`} />
                        <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                          {fw.name}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {fw.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Styling */}
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Styling Solution
                </label>
                <div className="space-y-2">
                  {stylingOptions.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setFormData({ ...formData, styling: option.id })}
                      className={`w-full p-4 text-left border-2 rounded-lg transition-all flex items-center justify-between ${
                        formData.styling === option.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                          {option.name}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {option.description}
                        </div>
                      </div>
                      {formData.styling === option.id && (
                        <Check className="w-5 h-5 text-blue-600" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* TypeScript Toggle */}
              <div>
                <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                      Use TypeScript
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Add type safety to your project
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.typescript}
                    onChange={(e) => setFormData({ ...formData, typescript: e.target.checked })}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <button
            onClick={handleBack}
            disabled={step === 1}
            className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Back
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
            >
              Cancel
            </button>

            {step < 3 ? (
              <button
                onClick={handleNext}
                disabled={!canProceed()}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleCreate}
                disabled={!canProceed()}
                className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Rocket className="w-4 h-4" />
                Create Project
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateProjectModal;
