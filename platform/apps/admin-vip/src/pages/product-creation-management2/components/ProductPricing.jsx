import React from 'react';
import Input from '../../../components/ui/Input';

const ProductPricing = ({ 
  price, 
  onPriceChange, 
  comparePrice, 
  onComparePriceChange, 
  currency, 
  onCurrencyChange 
}) => {
  const currencies = [
    { value: 'IRR', label: 'Iranian Rial (IRR)', symbol: '﷼' },
    { value: 'USD', label: 'US Dollar (USD)', symbol: '$' },
    { value: 'EUR', label: 'Euro (EUR)', symbol: '€' }
  ];

  const formatPrice = (price, currency) => {
    if (!price) return '0';
    
    const selectedCurrency = currencies.find(c => c.value === currency);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
    }).format(price);
  };

  const calculateDiscount = () => {
    if (!price || !comparePrice || comparePrice <= price) return 0;
    return Math.round(((comparePrice - price) / comparePrice) * 100);
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-success bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-success">3</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Pricing</h3>
          <p className="text-sm text-text-secondary">Set product pricing and currency</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Currency Selection */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Currency
          </label>
          <select
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            className="w-full md:w-48 bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            {currencies.map((curr) => (
              <option key={curr.value} value={curr.value}>
                {curr.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Main Price */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Price *
            </label>
            <div className="relative">
              <Input
                type="number"
                value={price}
                onChange={(e) => onPriceChange(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full pr-12"
                min="0"
                step="0.01"
                required
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span className="text-text-muted text-sm">
                  {currencies.find(c => c.value === currency)?.symbol}
                </span>
              </div>
            </div>
            {price > 0 && (
              <p className="text-xs text-text-muted mt-1">
                Formatted: {formatPrice(price, currency)}
              </p>
            )}
          </div>

          {/* Compare Price (for discounts) */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Compare Price (Optional)
            </label>
            <div className="relative">
              <Input
                type="number"
                value={comparePrice}
                onChange={(e) => onComparePriceChange(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full pr-12"
                min="0"
                step="0.01"
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span className="text-text-muted text-sm">
                  {currencies.find(c => c.value === currency)?.symbol}
                </span>
              </div>
            </div>
            <p className="text-xs text-text-muted mt-1">
              Show original price for discount display
            </p>
          </div>
        </div>

        {/* Discount Calculation */}
        {comparePrice > price && price > 0 && (
          <div className="bg-success bg-opacity-10 border border-success border-opacity-20 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-text-primary mb-1">
                  Discount Preview
                </h4>
                <p className="text-xs text-text-secondary">
                  How this will appear to customers
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <span className="text-lg font-semibold text-text-primary">
                    {formatPrice(price, currency)}
                  </span>
                  <span className="text-sm text-text-muted line-through">
                    {formatPrice(comparePrice, currency)}
                  </span>
                </div>
                <div className="text-xs text-success font-medium">
                  Save {calculateDiscount()}% ({formatPrice(comparePrice - price, currency)})
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pricing Tips */}
        <div className="bg-surface-700 rounded-lg p-4">
          <h4 className="text-sm font-medium text-text-primary mb-2">Pricing Guidelines</h4>
          <ul className="text-xs text-text-muted space-y-1">
            <li>• Research competitor pricing for similar products</li>
            <li>• Consider your profit margins and costs</li>
            <li>• Use compare price to show discounts and create urgency</li>
            <li>• Price endings in 9 or 99 can increase conversion rates</li>
            <li>• Test different price points to optimize sales</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ProductPricing;