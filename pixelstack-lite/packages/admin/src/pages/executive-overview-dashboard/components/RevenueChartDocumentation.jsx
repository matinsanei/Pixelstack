import React from 'react';
import { FileText, Info, TrendingUp } from 'lucide-react';

const RevenueChartDocumentation = () => {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center flex-shrink-0">
          <FileText size={18} className="text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">
            Revenue Chart Documentation
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Understanding your revenue performance metrics
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-blue-500 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Chart Overview
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              This chart displays revenue trends over time with AI-powered forecasting to help predict future performance.
              The blue line represents actual revenue data, while the dashed purple line shows AI predictions for upcoming periods.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <TrendingUp size={16} className="text-emerald-500 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Key Metrics
            </h4>
            <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <li>• <strong>Total Revenue:</strong> Sum of all revenue across the selected period</li>
              <li>• <strong>Growth Rate:</strong> Percentage change from start to end of period</li>
              <li>• <strong>Average Revenue:</strong> Mean revenue per data point</li>
              <li>• <strong>Forecast Accuracy:</strong> How well AI predictions match actual results</li>
              <li>• <strong>Trend Direction:</strong> Whether revenue is increasing, decreasing, or stable</li>
            </ul>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-4 h-4 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full mt-0.5 flex-shrink-0"></div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Data Sources
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Revenue data is aggregated from sales transactions, including online store, wholesale, and branch sales.
              Data is refreshed every 15 minutes to ensure real-time accuracy.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-4 h-4 bg-gradient-to-r from-violet-500 to-violet-600 rounded-full mt-0.5 flex-shrink-0"></div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              AI Forecasting
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Our AI model analyzes historical patterns, seasonal trends, and market conditions to provide accurate revenue forecasts.
              The forecast helps in strategic planning and resource allocation.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-4 h-4 bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full mt-0.5 flex-shrink-0"></div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Usage Tips
            </h4>
            <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <li>• Use time range selector to analyze different periods</li>
              <li>• Hover over data points for detailed information</li>
              <li>• Compare actual vs forecast to assess prediction accuracy</li>
              <li>• Export data for further analysis in external tools</li>
            </ul>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <strong>Last updated:</strong> {new Date().toLocaleDateString('fa-IR')} | <strong>Data refresh:</strong> Every 15 minutes | <strong>Next update:</strong> {new Date(Date.now() + 15 * 60 * 1000).toLocaleTimeString('fa-IR')}
          </p>
        </div>
      </div>
    </div>
  );
};

export default RevenueChartDocumentation;