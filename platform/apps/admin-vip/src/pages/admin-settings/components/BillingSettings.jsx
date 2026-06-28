import React, { useState } from 'react';
import { CreditCard, Users, HardDrive, Zap, FileText, Settings, Mail, Shield, CheckCircle, Info, Calendar, Bell, Key, RefreshCw, Download, Eye, Check } from 'lucide-react';

const BillingSettings = () => {
  const [billingInfo] = useState({
    plan: 'Docker Edition',
    billingCycle: 'yearly',
    nextBilling: '2026-02-15',
    paymentMethod: '**** **** **** 4242',
    usage: {
      users: { current: 12, limit: 25 },
      storage: { current: 2.4, limit: 10 },
      apiCalls: { current: 45000, limit: 100000 }
    }
  });

  const [invoices] = useState([
    { id: 'INV-001', date: '2026-01-15', amount: '$29.99', status: 'paid' },
    { id: 'INV-002', date: '2025-12-15', amount: '$29.99', status: 'paid' },
    { id: 'INV-003', date: '2025-11-15', amount: '$29.99', status: 'paid' },
  ]);

  const plans = [
    {
      name: 'Docker Edition',
      Icon: Zap,
      price: '$5,000/year',
      buttonText: 'Get Started Instantly',
      buttonPrimary: true,
      available: true,
      features: [
        { icon: Zap, text: 'Instant delivery — Automatic' },
        { icon: Settings, text: 'Install Script' },
        { icon: Shield, text: 'HA: Lite (1 replica)' },
        { icon: Mail, text: 'Email support' },
        { icon: CheckCircle, text: 'Zero effort (after script creation)' },
        { text: 'Target: Startups / Agencies' }
      ],
      popular: true,
    },
    {
      name: 'Kubernetes Edition',
      icon: Shield,
      price: 'Custom Pricing',
      buttonText: 'Contact Sales',
      buttonPrimary: false,
      available: false,
      features: [
        { icon: FileText, text: 'Contractual — 1 day delay' },
        { icon: Settings, text: 'Manual setup (hands-on/remote)' },
        { icon: Shield, text: 'HA: Full (multi-node)' },
        { icon: Mail, text: 'Priority + Onboarding Call support' },
        { icon: Info, text: 'Each customer = 1 day work' },
        { text: 'Target: Large companies' }
      ],
      popular: false,
    },
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'pending': return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
      case 'failed': return 'bg-red-500/20 text-red-300 border border-red-500/30';
      default: return 'bg-white/5 text-neutral-400 border border-white/10';
    }
  };

  const UsageMeter = ({ icon: Icon, label, current, limit, unit, color }) => (
    <div className="text-center p-4 bg-white/[0.03] border border-white/10 rounded-xl">
      <div className="flex items-center justify-center gap-2 mb-2">
        <Icon size={20} className={color} />
        <span className="text-xl sm:text-2xl font-bold text-white">{current}{unit || ''}</span>
      </div>
      <div className="text-sm text-neutral-500">of {limit}{unit || ''} {label}</div>
      <div className="w-full bg-white/5 rounded-full h-2 mt-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${color.replace('text-', 'bg-')}`}
          style={{ width: `${(current / limit) * 100}%` }}
        ></div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Billing & Subscription</h2>
        <p className="text-neutral-500 text-sm mt-1">Manage your subscription and billing information</p>
      </div>

      {/* Current Plan */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-indigo-500/10 rounded-lg">
            <CreditCard size={20} className="text-indigo-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Current plan</h3>
            <p className="text-sm text-neutral-500">Your active subscription and usage details</p>
          </div>
        </div>

        <div className="bg-gradient-to-r from-indigo-500/5 to-violet-500/5 border border-indigo-500/20 rounded-xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <div>
              <h4 className="text-xl sm:text-2xl font-bold text-white">{billingInfo.plan} Plan</h4>
              <p className="text-neutral-400">
                ${billingInfo.billingCycle === 'monthly' ? '417' : '5,000'} per {billingInfo.billingCycle}
              </p>
            </div>
            <div className="self-start sm:self-auto">
              <span className="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <div className="w-2 h-2 bg-emerald-400 rounded-full mr-2 animate-pulse"></div>
                Active
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6">
            <UsageMeter icon={Users} label="users" current={billingInfo.usage.users.current} limit={billingInfo.usage.users.limit} color="text-indigo-400" />
            <UsageMeter icon={HardDrive} label="storage" current={billingInfo.usage.storage.current} limit={billingInfo.usage.storage.limit} unit="GB" color="text-violet-400" />
            <UsageMeter icon={Zap} label="API calls" current={billingInfo.usage.apiCalls.current} limit={billingInfo.usage.apiCalls.limit} color="text-emerald-400" />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-4 border-t border-white/10 gap-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
              <span>Next billing: <span className="font-medium text-white">{new Date(billingInfo.nextBilling).toLocaleDateString()}</span></span>
              <span>Payment: <span className="font-medium text-white">{billingInfo.paymentMethod}</span></span>
            </div>
            <div className="flex flex-wrap gap-3 self-start sm:self-auto">
              <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors">
                Change plan
              </button>
              <button className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-300 hover:bg-red-500/20 transition-colors">
                Cancel subscription
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Available Plans */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-emerald-500/10 rounded-lg">
            <Zap size={20} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Choose your plan</h3>
            <p className="text-sm text-neutral-500">Select the perfect plan for your business needs</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative border rounded-xl p-4 sm:p-6 transition-all duration-300 hover:shadow-lg flex flex-col h-full ${
                plan.popular
                  ? 'border-indigo-500/50 bg-gradient-to-br from-indigo-500/10 to-violet-500/10'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg">
                    Most Popular
                  </span>
                </div>
              )}

              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <plan.Icon className="w-8 h-8 text-indigo-400" />
                  <h4 className="text-lg sm:text-xl font-bold text-white">
                    {plan.name}
                  </h4>
                </div>
                <div className="text-xl sm:text-2xl font-bold text-white mb-4">
                  {plan.price}
                </div>
              </div>

              <ul className="space-y-3 mb-6 flex-1">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-neutral-400">
                    <div className="p-1 rounded-full mt-0.5 flex-shrink-0 bg-indigo-500/10">
                      {feature.icon ? (
                        <feature.icon size={12} className="text-indigo-400" />
                      ) : (
                        <Check size={12} className="text-indigo-400" />
                      )}
                    </div>
                    <span>{feature.text}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-4 border-t border-white/10">
                <button
                  disabled={!plan.available}
                  className={`w-full py-3 rounded-xl text-sm font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${
                    plan.buttonPrimary
                      ? 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-500/20'
                      : 'bg-white/5 border border-white/10 text-neutral-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {plan.buttonText}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 p-4 bg-gradient-to-r from-blue-500/5 to-violet-500/5 rounded-xl border border-blue-500/20">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <Info size={16} className="text-blue-400" />
            </div>
            <div>
              <h4 className="font-medium text-white">Enterprise Licensing</h4>
              <p className="text-sm text-neutral-500">
                Choose the deployment model that best fits your infrastructure needs and scale requirements.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Method */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-amber-500/10 rounded-lg">
            <CreditCard size={20} className="text-amber-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Payment method</h3>
            <p className="text-sm text-neutral-500">Manage your payment information</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-blue-500 to-violet-600 rounded-xl">
              <CreditCard size={24} className="text-white" />
            </div>
            <div>
              <p className="font-medium text-white">&#8226;&#8226;&#8226;&#8226; &#8226;&#8226;&#8226;&#8226; &#8226;&#8226;&#8226;&#8226; 4242</p>
              <p className="text-sm text-neutral-500">Visa ending in 4242 &middot; Expires 12/26</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-auto">
            <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors">
              Update
            </button>
            <button className="px-4 py-2 text-sm text-neutral-600 hover:text-red-400 transition-colors">
              Remove
            </button>
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-500/5 rounded-xl border border-blue-500/20">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <Shield size={16} className="text-blue-400" />
            </div>
            <div>
              <h4 className="font-medium text-white">Secure payments</h4>
              <p className="text-sm text-neutral-500">
                Your payment information is encrypted and secure. We never store your full card details.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Billing History */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <FileText size={20} className="text-blue-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Billing history</h3>
            <p className="text-sm text-neutral-500">View and download your past invoices</p>
          </div>
        </div>

        <div className="space-y-3">
          {invoices.map((invoice) => (
            <div key={invoice.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
              <div className="flex items-center gap-4">
                <div className="p-2 bg-white/5 rounded-lg">
                  <FileText size={16} className="text-neutral-500" />
                </div>
                <div>
                  <p className="font-medium text-white">{invoice.id}</p>
                  <p className="text-sm text-neutral-500">{new Date(invoice.date).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 self-start sm:self-auto">
                <span className="font-medium text-white">{invoice.amount}</span>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                  {invoice.status}
                </span>
                <button className="p-1 text-neutral-600 hover:text-white transition-colors">
                  <Download size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors">
            <Eye size={16} />
            View all invoices
          </button>
        </div>
      </div>

      {/* Billing Settings */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-violet-500/10 rounded-lg">
            <Settings size={20} className="text-violet-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Billing settings</h3>
            <p className="text-sm text-neutral-500">Configure your billing preferences</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
            <div className="flex-1">
              <label className="flex items-center gap-2 text-sm font-medium text-white mb-1">
                <Calendar size={16} className="text-neutral-500" />
                <span>Billing cycle</span>
              </label>
              <p className="text-xs text-neutral-500">
                Change how often you're billed. Yearly saves you money!
              </p>
            </div>
            <div className="px-4 py-2 border border-white/10 rounded-xl bg-white/5 text-sm text-white self-start sm:self-auto">
              Yearly (Enterprise License)
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
            <div className="flex-1">
              <label className="flex items-center gap-2 text-sm font-medium text-white mb-1">
                <Mail size={16} className="text-neutral-500" />
                <span>Email receipts</span>
              </label>
              <p className="text-xs text-neutral-500">
                Receive email receipts for all payments and billing updates
              </p>
            </div>
            <button className="relative inline-flex h-6 w-11 flex-shrink-0 rounded-full bg-indigo-500 transition-colors self-start sm:self-auto">
              <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform translate-x-5 ml-5 mt-0.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
            <div className="flex-1">
              <label className="flex items-center gap-2 text-sm font-medium text-white mb-1">
                <Bell size={16} className="text-neutral-500" />
                <span>Billing notifications</span>
              </label>
              <p className="text-xs text-neutral-500">
                Get notified about upcoming charges and billing issues
              </p>
            </div>
            <button className="relative inline-flex h-6 w-11 flex-shrink-0 rounded-full bg-indigo-500 transition-colors self-start sm:self-auto">
              <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform translate-x-5 ml-5 mt-0.5" />
            </button>
          </div>
        </div>
      </div>

      {/* License Validation */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-emerald-500/10 rounded-lg">
            <Key size={20} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">License validation</h3>
            <p className="text-sm text-neutral-500">Verify your license status and validity</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl bg-white/[0.02] gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <CheckCircle size={16} className="text-emerald-400" />
              </div>
              <div>
                <h4 className="font-medium text-white">License status</h4>
                <p className="text-sm text-neutral-500">Valid until December 31, 2026</p>
              </div>
            </div>
            <div className="self-start sm:self-auto">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Active
              </span>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-white mb-1">
              <Key size={16} className="text-neutral-500" />
              <span>License key</span>
            </label>
            <p className="text-xs text-neutral-500 mb-3">
              Enter your license key to validate or update your license
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
            />
            <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors self-start sm:self-auto">
              <RefreshCw size={16} />
              Validate
            </button>
          </div>

          <div className="p-4 bg-blue-500/5 rounded-xl border border-blue-500/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Info size={16} className="text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium text-white">License information</h4>
                <p className="text-sm text-neutral-500">
                  Your license is automatically validated. If you encounter issues, contact support.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingSettings;
