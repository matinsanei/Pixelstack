import React from 'react';
import { CheckCircle, ArrowRight, Server, Database, Globe, Shield } from 'lucide-react';

const GettingStarted = () => {
  const steps = [
    {
      step: 1,
      title: 'Environment Setup',
      description: 'Clone repository and configure environment variables',
      details: [
        'Clone the PixelStack Enterprise repository',
        'Copy .env.example to .env and configure secrets',
        'Update hosts file for local domain resolution'
      ],
      icon: Server
    },
    {
      step: 2,
      title: 'Infrastructure Launch',
      description: 'Build and start the complete microservices stack',
      details: [
        'Run docker compose up -d --build',
        'Wait for PostgreSQL cluster initialization',
        'Verify all services are healthy'
      ],
      icon: Database
    },
    {
      step: 3,
      title: 'Access Services',
      description: 'Connect to web interfaces and APIs',
      details: [
        'Access admin panel at admin.pixelstack.cloud',
        'Configure Strapi CMS at cms.pixelstack.cloud',
        'Set up Saleor dashboard at dashboard.pixelstack.cloud'
      ],
      icon: Globe
    },
    {
      step: 4,
      title: 'Security Configuration',
      description: 'Update default credentials and secure deployment',
      details: [
        'Change all default passwords in .env',
        'Configure SSL certificates for production',
        'Set up monitoring and alerting'
      ],
      icon: Shield
    }
  ];

  const prerequisites = [
    { label: 'Docker', version: 'v24.0+', required: true },
    { label: 'Docker Compose', version: 'v2.0+', required: true },
    { label: 'CPU', version: '4+ Cores', required: false },
    { label: 'RAM', version: '8GB+', required: false },
    { label: 'Storage', version: '50GB SSD', required: false }
  ];

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-2xl p-6 border border-blue-200 dark:border-blue-800">
        <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">
          System Requirements
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {prerequisites.map((req, index) => (
            <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <CheckCircle className={`w-5 h-5 ${req.required ? 'text-green-500' : 'text-orange-500'}`} />
              <div>
                <span className="font-medium text-slate-900 dark:text-white">{req.label}</span>
                <span className="text-sm text-slate-600 dark:text-slate-400 ml-2">{req.version}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <div key={index} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-xl flex items-center justify-center">
                    <span className="text-xl font-bold text-blue-600 dark:text-blue-400">{step.step}</span>
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                    <h4 className="text-xl font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    {step.description}
                  </p>
                  <ul className="space-y-2">
                    {step.details.map((detail, detailIndex) => (
                      <li key={detailIndex} className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <ArrowRight className="w-4 h-4 text-blue-500 flex-shrink-0" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold mb-2">Ready to Launch?</h3>
            <p className="text-green-100 mb-4">
              Follow these steps to get your PixelStack Enterprise platform running in minutes.
            </p>
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                35+ Microservices
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Production Ready
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Auto-Scalable
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold mb-1">4</div>
            <div className="text-green-200">Simple Steps</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GettingStarted;