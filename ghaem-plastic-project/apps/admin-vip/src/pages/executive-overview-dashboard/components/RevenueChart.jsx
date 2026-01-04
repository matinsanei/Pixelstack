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
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xl">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
            <Calendar size={14} className="text-slate-500" />
            <p className="text-sm font-semibold text-slate-900">{label}</p>
          </div>
          <div className="space-y-2">
            {payload.map((entry, index) => (
              <div key={index} className="flex items-center justify-between gap-8">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full shadow-sm"
                    style={{ backgroundColor: entry.color }}
                  ></div>
                  <span className="text-xs text-slate-600 font-medium">{entry.name}</span>
                </div>
                <span className="text-sm font-bold text-slate-900">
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
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="text-center text-slate-500 py-8">
          <TrendingUp size={48} className="mx-auto mb-3 opacity-30" />
          <p>No revenue data available</p>
        </div>
      </div>
    );
  }

  // Calculate stats
  const totalRevenue = data.reduce((sum, item) => sum + (item.revenue || 0), 0);
  const avgRevenue = totalRevenue / data.filter(item => item.revenue).length;
  const growth = data.length >= 2 ? 
    ((data[data.length - 1]?.revenue - data[0]?.revenue) / data[0]?.revenue * 100).toFixed(1) : 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <TrendingUp size={18} className="text-blue-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Revenue Trend</h3>
            </div>
            <p className="text-sm text-slate-600">Performance tracking with AI forecast</p>
          </div>
          
          {/* Time Range Selector */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
            {['1M', '3M', '6M', '1Y'].map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  timeRange === range
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-lg p-3 border border-slate-100">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={14} className="text-slate-500" />
              <span className="text-xs text-slate-600 font-medium">Total Revenue</span>
            </div>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(totalRevenue)}</p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-100">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp size={14} className="text-emerald-600" />
              <span className="text-xs text-slate-600 font-medium">Growth</span>
            </div>
            <p className="text-lg font-bold text-emerald-600">+{growth}%</p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-100">
            <div className="flex items-center gap-2 mb-1">
              <Calendar size={14} className="text-slate-500" />
              <span className="text-xs text-slate-600 font-medium">Average</span>
            </div>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(avgRevenue)}</p>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="p-6">
        <div className="flex items-center justify-end gap-6 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full shadow-sm"></div>
            <span className="text-xs font-semibold text-slate-700">Actual Revenue</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gradient-to-r from-violet-500 to-violet-600 rounded-full shadow-sm border-2 border-white" style={{ borderStyle: 'dashed' }}></div>
            <span className="text-xs font-semibold text-slate-700">AI Forecast</span>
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
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="#94a3b8"
                fontSize={11}
                fontWeight={500}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                fontWeight={500}
                tickFormatter={formatCurrency}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }} />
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