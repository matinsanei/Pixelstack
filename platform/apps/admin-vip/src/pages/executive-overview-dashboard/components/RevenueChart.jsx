import React, { useState } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { TrendingUp, Calendar, DollarSign } from 'lucide-react';

const RevenueChart = ({ data }) => {
  const [timeRange, setTimeRange] = useState('6M');
  
  const formatCurrency = (value) => {
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
    return value.toLocaleString('en-US');
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-xl">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100 dark:border-slate-700">
            <Calendar size={14} className="text-slate-500 dark:text-slate-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          </div>
          <div className="space-y-2">
            {payload.map((entry, index) => (
              <div key={index} className="flex items-center justify-between gap-8">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full shadow-sm"
                    style={{ backgroundColor: entry.color }}
                  ></div>
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">{entry.name}</span>
                </div>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {formatCurrency(entry.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  if (!data || data.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <div className="text-center text-slate-500 dark:text-slate-400 py-8">
          <TrendingUp size={48} className="mx-auto mb-3 opacity-30" />
          <p>No revenue data available</p>
        </div>
      </div>
    );
  }

  // Calculate stats
  const totalRevenue = data.reduce((sum, item) => sum + (item.actual || 0), 0);
  const validData = data.filter(item => item.actual > 0);
  const avgRevenue = validData.length > 0 ? totalRevenue / validData.length : 0;
  const growth = validData.length >= 2 ? 
    ((validData[validData.length - 1]?.actual - validData[0]?.actual) / validData[0]?.actual * 100) : 0;
  const growthStr = isNaN(growth) ? '0.0' : growth.toFixed(1);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-900">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                <TrendingUp size={18} className="text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Revenue Trend</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">Performance tracking with AI forecast</p>
          </div>
          
          {/* Time Range Selector */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
            {['1M', '3M', '6M', '1Y'].map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  timeRange === range
                    ? 'bg-white dark:bg-slate-600 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-700 rounded-lg p-3 border border-slate-100 dark:border-slate-600">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={14} className="text-slate-500 dark:text-slate-400" />
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Total Revenue</span>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{formatCurrency(totalRevenue)}</p>
          </div>
          <div className="bg-white dark:bg-slate-700 rounded-lg p-3 border border-slate-100 dark:border-slate-600">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Growth</span>
            </div>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">+{growthStr}%</p>
          </div>
          <div className="bg-white dark:bg-slate-700 rounded-lg p-3 border border-slate-100 dark:border-slate-600">
            <div className="flex items-center gap-2 mb-1">
              <Calendar size={14} className="text-slate-500 dark:text-slate-400" />
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Average</span>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{formatCurrency(avgRevenue)}</p>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="p-6">
        <div className="flex items-center justify-end gap-6 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full shadow-sm"></div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Actual Revenue</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gradient-to-r from-violet-500 to-violet-600 rounded-full shadow-sm border-2 border-white dark:border-slate-800" style={{ borderStyle: 'dashed' }}></div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">AI Forecast</span>
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05}/>
                </linearGradient>
                <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-600" vertical={false} />
              <XAxis
                dataKey="month"
                stroke="#94a3b8"
                className="dark:stroke-slate-400"
                fontSize={11}
                fontWeight={500}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                className="dark:stroke-slate-400"
                fontSize={11}
                fontWeight={500}
                tickFormatter={formatCurrency}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#cbd5e1', className: 'dark:stroke-slate-600', strokeWidth: 1 }} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#3b82f6"
                strokeWidth={3}
                fill="url(#revenueGradient)"
                name="Actual"
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4, stroke: '#fff' }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: '#3b82f6' }}
              />
              <Area
                type="monotone"
                dataKey="forecast"
                stroke="#8b5cf6"
                strokeWidth={3}
                strokeDasharray="8 4"
                fill="url(#forecastGradient)"
                name="Forecast"
                dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4, stroke: '#fff', strokeDasharray: '0' }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: '#8b5cf6' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default RevenueChart;