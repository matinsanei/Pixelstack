import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import LicenseManagement from './LicenseManagement';

const BillingSettings = () => {
  const [activeTab, setActiveTab] = useState('subscription'); // 'subscription' or 'license'
  const [billingInfo, setBillingInfo] = useState({
    plan: 'Pro',
    billingCycle: 'monthly',
    nextBilling: '2026-02-15',
    paymentMethod: '**** **** **** 4242',
    usage: {
      users: { current: 12, limit: 25 },
      storage: { current: 2.4, limit: 10 }, // GB
      apiCalls: { current: 45000, limit: 100000 }
    }
  });

  const [invoices, setInvoices] = useState([
    { id: 'INV-001', date: '2026-01-15', amount: '$29.99', status: 'paid' },
    { id: 'INV-002', date: '2025-12-15', amount: '$29.99', status: 'paid' },
    { id: 'INV-003', date: '2025-11-15', amount: '$29.99', status: 'paid' },
  ]);

  const plans = [
    {
      name: 'Starter',
      price: '$250',
      yearlyPrice: '$3,000',
      period: 'month',
      features: [
        'Up to 10 users',
        '50GB storage',
        '500K API calls/month',
        'Basic support',
        'Standard analytics'
      ],
      popular: false,
      color: 'blue'
    },
    {
      name: 'Professional',
      price: '$417',
      yearlyPrice: '$5,000',
      period: 'month',
      features: [
        'Up to 50 users',
        '250GB storage',
        '2M API calls/month',
        'Priority support',
        'Advanced analytics',
        'Custom integrations',
        'API rate limits'
      ],
      popular: true,
      color: 'purple'
    },
    {
      name: 'Enterprise',
      price: '$583',
      yearlyPrice: '$7,000',
      period: 'month',
      features: [
        'Unlimited users',
        '1TB storage',
        '10M API calls/month',
        '24/7 dedicated support',
        'Custom analytics',
        'White-label solution',
        'SLA guarantee',
        'Advanced security'
      ],
      popular: false,
      color: 'gold'
    },
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
      case 'pending': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
      case 'failed': return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
      default: return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-700';
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Billing & License</h2>
        <p className="text-text-secondary">Manage your subscription, billing information, and license</p>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6 border-b border-border">
        <nav className="flex space-x-8">
          <button
            onClick={() => setActiveTab('subscription')}
            className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'subscription'
                ? 'border-primary text-primary'
                : 'border-transparent text-text-secondary hover:text-text-primary hover:border-border'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Icon name="CreditCard" size={18} />
              <span>Subscription & Billing</span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('license')}
            className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'license'
                ? 'border-primary text-primary'
                : 'border-transparent text-text-secondary hover:text-text-primary hover:border-border'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Icon name="Key" size={18} />
              <span>License Management</span>
            </div>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'license' ? (
        <LicenseManagement />
      ) : (
      <div className="space-y-8">
        {/* Current Plan */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Icon name="CreditCard" size={20} className="text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Current plan</h3>
              <p className="text-sm text-text-secondary">Your active subscription and usage details</p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 rounded-xl p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h4 className="text-2xl font-bold text-text-primary">{billingInfo.plan} Plan</h4>
                <p className="text-text-secondary">
                  ${billingInfo.billingCycle === 'monthly' ? '417' : '5,000'} per {billingInfo.billingCycle}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <span className="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                  Active
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="text-center p-4 bg-background/50 rounded-lg border border-border/50">
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <Icon name="Users" size={20} className="text-primary" />
                  <span className="text-2xl font-bold text-text-primary">{billingInfo.usage.users.current}</span>
                </div>
                <div className="text-sm text-text-secondary">of {billingInfo.usage.users.limit} users</div>
                <div className="w-full bg-border rounded-full h-2 mt-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(billingInfo.usage.users.current / billingInfo.usage.users.limit) * 100}%` }}
                  ></div>
                </div>
              </div>

              <div className="text-center p-4 bg-background/50 rounded-lg border border-border/50">
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <Icon name="HardDrive" size={20} className="text-accent" />
                  <span className="text-2xl font-bold text-text-primary">{billingInfo.usage.storage.current}GB</span>
                </div>
                <div className="text-sm text-text-secondary">of {billingInfo.usage.storage.limit}GB storage</div>
                <div className="w-full bg-border rounded-full h-2 mt-2">
                  <div
                    className="bg-accent h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(billingInfo.usage.storage.current / billingInfo.usage.storage.limit) * 100}%` }}
                  ></div>
                </div>
              </div>

              <div className="text-center p-4 bg-background/50 rounded-lg border border-border/50">
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <Icon name="Zap" size={20} className="text-success" />
                  <span className="text-2xl font-bold text-text-primary">{billingInfo.usage.apiCalls.current.toLocaleString()}</span>
                </div>
                <div className="text-sm text-text-secondary">of {billingInfo.usage.apiCalls.limit.toLocaleString()} API calls</div>
                <div className="w-full bg-border rounded-full h-2 mt-2">
                  <div
                    className="bg-success h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(billingInfo.usage.apiCalls.current / billingInfo.usage.apiCalls.limit) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <div className="flex items-center space-x-4">
                <div className="text-sm text-text-secondary">
                  Next billing: <span className="font-medium text-text-primary">{new Date(billingInfo.nextBilling).toLocaleDateString()}</span>
                </div>
                <div className="text-sm text-text-secondary">
                  Payment method: <span className="font-medium text-text-primary">{billingInfo.paymentMethod}</span>
                </div>
              </div>
              <div className="flex space-x-3">
                <Button variant="outline" className="hover:bg-primary/5 hover:border-primary/50">
                  Change plan
                </Button>
                <Button variant="outline" className="hover:bg-red-50 hover:border-red-200 dark:hover:bg-red-900/20">
                  Cancel subscription
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Available Plans */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-success/10 rounded-lg">
              <Icon name="Zap" size={20} className="text-success" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Choose your plan</h3>
              <p className="text-sm text-text-secondary">Select the perfect plan for your business needs</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative border rounded-xl p-6 transition-all duration-300 hover:shadow-lg flex flex-col h-full ${
                  plan.popular
                    ? 'border-primary bg-gradient-to-br from-primary/5 to-accent/5 shadow-primary/10 scale-105'
                    : 'border-border bg-background hover:border-primary/50'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gradient-to-r from-primary to-accent text-white shadow-lg">
                      Most Popular
                    </span>
                  </div>
                )}

                <div className="text-center mb-6">
                  <h4 className={`text-xl font-bold text-text-primary mb-2 ${
                    plan.color === 'gold' ? 'text-yellow-600 dark:text-yellow-400' : ''
                  }`}>
                    {plan.name}
                  </h4>
                  <div className="flex items-baseline justify-center space-x-1">
                    <span className="text-4xl font-bold text-text-primary">{plan.price}</span>
                    <span className="text-text-secondary">/month</span>
                  </div>
                  <p className="text-sm text-text-muted mt-1">
                    or {plan.yearlyPrice} yearly
                  </p>
                </div>

                <ul className="space-y-3 mb-6 flex-1">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start space-x-3 text-sm text-text-secondary">
                      <div className={`p-1 rounded-full mt-0.5 flex-shrink-0 ${
                        plan.color === 'gold'
                          ? 'bg-yellow-100 dark:bg-yellow-900/30'
                          : plan.color === 'purple'
                          ? 'bg-purple-100 dark:bg-purple-900/30'
                          : 'bg-blue-100 dark:bg-blue-900/30'
                      }`}>
                        <Icon name="Check" size={12} className={
                          plan.color === 'gold'
                            ? 'text-yellow-600 dark:text-yellow-400'
                            : plan.color === 'purple'
                            ? 'text-purple-600 dark:text-purple-400'
                            : 'text-blue-600 dark:text-blue-400'
                        } />
                      </div>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-4 border-t border-border/50">
                  <Button
                    variant={plan.popular ? "primary" : "outline"}
                    className={`w-full py-3 transition-all duration-200 ${
                      plan.popular
                        ? 'hover:shadow-lg hover:scale-105'
                        : 'hover:bg-primary hover:text-white hover:border-primary'
                    }`}
                  >
                    {plan.name === billingInfo.plan ? 'Current Plan' : 'Upgrade Now'}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                <Icon name="Info" size={16} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-200">Save with yearly billing</h4>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Get 2 months free when you pay annually. Cancel anytime.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-warning/10 rounded-lg">
              <Icon name="CreditCard" size={20} className="text-warning" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Payment method</h3>
              <p className="text-sm text-text-secondary">Manage your payment information</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50 hover:bg-background transition-colors duration-200">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                <Icon name="CreditCard" size={24} className="text-white" />
              </div>
              <div>
                <p className="font-medium text-text-primary">•••• •••• •••• 4242</p>
                <p className="text-sm text-text-secondary">Visa ending in 4242 • Expires 12/26</p>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" className="hover:bg-primary/5 hover:border-primary/50">
                Update
              </Button>
              <Button variant="ghost" className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20">
                Remove
              </Button>
            </div>
          </div>

          <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                <Icon name="Shield" size={16} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-200">Secure payments</h4>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Your payment information is encrypted and secure. We never store your full card details.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Billing History */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-info/10 rounded-lg">
              <Icon name="Receipt" size={20} className="text-info" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Billing history</h3>
              <p className="text-sm text-text-secondary">View and download your past invoices</p>
            </div>
          </div>

          <div className="space-y-3">
            {invoices.map((invoice) => (
              <div key={invoice.id} className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50 hover:bg-background transition-colors duration-200">
                <div className="flex items-center space-x-4">
                  <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-lg">
                    <Icon name="FileText" size={16} className="text-text-secondary" />
                  </div>
                  <div>
                    <p className="font-medium text-text-primary">{invoice.id}</p>
                    <p className="text-sm text-text-secondary">{new Date(invoice.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <span className="font-medium text-text-primary">{invoice.amount}</span>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                    {invoice.status}
                  </span>
                  <Button variant="ghost" size="sm" className="hover:bg-primary/5">
                    <Icon name="Download" size={16} />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <Button variant="outline" className="hover:bg-primary/5 hover:border-primary/50">
              <Icon name="Eye" size={16} className="mr-2" />
              View all invoices
            </Button>
          </div>
        </div>

        {/* Billing Settings */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-secondary/10 rounded-lg">
              <Icon name="Settings" size={20} className="text-secondary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Billing settings</h3>
              <p className="text-sm text-text-secondary">Configure your billing preferences</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex-1">
                <label className="flex items-center space-x-2 text-sm font-medium text-text-primary mb-1">
                  <Icon name="Calendar" size={16} className="text-text-muted" />
                  <span>Billing cycle</span>
                </label>
                <p className="text-xs text-text-secondary">
                  Change how often you're billed. Yearly saves you money!
                </p>
              </div>
              <select
                value={billingInfo.billingCycle}
                onChange={(e) => setBillingInfo(prev => ({ ...prev, billingCycle: e.target.value }))}
                className="px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly (Save 17%)</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex-1">
                <label className="flex items-center space-x-2 text-sm font-medium text-text-primary mb-1">
                  <Icon name="Mail" size={16} className="text-text-muted" />
                  <span>Email receipts</span>
                </label>
                <p className="text-xs text-text-secondary">
                  Receive email receipts for all payments and billing updates
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/25 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex-1">
                <label className="flex items-center space-x-2 text-sm font-medium text-text-primary mb-1">
                  <Icon name="Bell" size={16} className="text-text-muted" />
                  <span>Billing notifications</span>
                </label>
                <p className="text-xs text-text-secondary">
                  Get notified about upcoming charges and billing issues
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/25 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>
          </div>
        </div>

        {/* License Validation */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-success/10 rounded-lg">
              <Icon name="Key" size={20} className="text-success" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">License validation</h3>
              <p className="text-sm text-text-secondary">Verify your license status and validity</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 dark:bg-green-900/50 rounded-lg">
                  <Icon name="CheckCircle" size={16} className="text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h4 className="font-medium text-text-primary">License status</h4>
                  <p className="text-sm text-text-secondary">Valid until December 31, 2026</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                  Active
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex-1">
                <label className="flex items-center space-x-2 text-sm font-medium text-text-primary mb-1">
                  <Icon name="Shield" size={16} className="text-text-muted" />
                  <span>License key</span>
                </label>
                <p className="text-xs text-text-secondary">
                  Enter your license key to validate or update your license
                </p>
              </div>
            </div>

            <div className="flex space-x-3">
              <input
                type="text"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="flex-1 px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
              />
              <Button variant="outline" className="px-6 hover:bg-primary/5 hover:border-primary/50">
                <Icon name="RefreshCw" size={16} className="mr-2" />
                Validate
              </Button>
            </div>

            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                  <Icon name="Info" size={16} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h4 className="font-medium text-blue-900 dark:text-blue-200">License information</h4>
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    Your license is automatically validated. If you encounter issues, contact support.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};

export default BillingSettings;