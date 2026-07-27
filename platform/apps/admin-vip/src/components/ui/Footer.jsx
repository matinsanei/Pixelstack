import React from 'react';
import Icon from '../AppIcon';

const Footer = () => {
  const DOMAIN = import.meta.env.VITE_DOMAIN_NAME || 'pixelstack.cloud';
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border-t border-slate-700 dark:border-slate-600 mt-auto">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand Section */}
          <div className="md:col-span-2">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <Icon name="Zap" size={24} color="#FFFFFF" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">PixelStack</h3>
                <p className="text-sm text-slate-400">Enterprise Dashboard</p>
              </div>
            </div>
            <p className="text-slate-300 text-sm leading-relaxed mb-4">
              Powerful enterprise-grade dashboard solution for modern businesses.
              Built with cutting-edge technology for real-time insights and analytics.
            </p>
            <div className="flex items-center space-x-4">
              <a
                href="https://github.com/matinsanei"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-white transition-colors duration-200"
              >
                <Icon name="Github" size={20} />
              </a>
              <a
                href={`mailto:contact@${DOMAIN}`}
                className="text-slate-400 hover:text-white transition-colors duration-200"
              >
                <Icon name="Mail" size={20} />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold mb-4">Quick Links</h4>
            <ul className="space-y-2">
              <li>
                <a href="/executive-overview-dashboard" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                  Executive Overview
                </a>
              </li>
              <li>
                <a href="/operations-command-center" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                  Operations Center
                </a>
              </li>
              <li>
                <a href="/sales-analytics-dashboard" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                  Sales Analytics
                </a>
              </li>
              <li>
                <a href="/customer-intelligence-hub" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                  Customer Hub
                </a>
              </li>
            </ul>
          </div>

          {/* Creator Section */}
          <div>
            <h4 className="text-white font-semibold mb-4">Created By</h4>
            <div className="bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-lg p-4 border border-blue-500/20">
              <div className="flex items-center space-x-3 mb-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">MS</span>
                </div>
                <div>
                  <h5 className="text-white font-semibold">Matin Sanei</h5>
                  <p className="text-slate-400 text-sm">Full Stack Developer</p>
                </div>
              </div>
              <a
                href="https://github.com/matinsanei"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-2 text-blue-400 hover:text-blue-300 transition-colors duration-200 text-sm font-medium"
              >
                <Icon name="Github" size={16} />
                <span>@matinsanei</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-slate-700 dark:border-slate-600">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
            <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0 md:space-x-6">
              <p className="text-slate-400 text-sm">
                © {currentYear} PixelStack Enterprise. All rights reserved.
              </p>
              <div className="flex items-center space-x-4 text-xs text-slate-500">
                <span>Built with ❤️ using React & Node.js</span>
                <span>•</span>
                <span>v2.0.0</span>
              </div>
            </div>

            <div className="flex items-center space-x-6">
              <a href="/privacy" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                Privacy Policy
              </a>
              <a href="/terms" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                Terms of Service
              </a>
              <a href="/support" className="text-slate-400 hover:text-white transition-colors duration-200 text-sm">
                Support
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;