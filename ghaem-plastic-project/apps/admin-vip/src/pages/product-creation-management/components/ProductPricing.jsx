import React from 'react';
import Input from '../../../components/ui/Input';

const ProductPricing = ({ 
  prices, 
  onPricesChange,
  availableChannels
}) => {

  const handlePriceChange = (channelId, field, value) => {
    onPricesChange(prevPrices => ({
      ...prevPrices,
      [channelId]: {
        ...prevPrices[channelId],
        [field]: parseFloat(value) || 0,
      },
    }));
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-success bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-success">3</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Pricing</h3>
          <p className="text-sm text-text-secondary">Set product pricing for each channel</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Pricing for each channel */}
        {availableChannels.map(channel => (
          <div key={channel.id} className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border border-border rounded-md bg-background">
            <h4 className="col-span-full text-base font-medium text-text-primary mb-2">
              {channel.name} ({channel.slug})
            </h4>
            
            {/* Main Price */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Price *
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={prices[channel.id]?.price || ''}
                  onChange={(e) => handlePriceChange(channel.id, 'price', e.target.value)}
                  placeholder="0"
                  className="w-full pr-12"
                  min="0"
                  step="0.01"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-text-muted text-sm">
                    {/* Assuming IRR as default currency for now */}
                    ﷼
                  </span>
                </div>
              </div>
            </div>

            {/* Compare Price (for discounts) */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Cost Price (Optional)
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={prices[channel.id]?.costPrice || ''}
                  onChange={(e) => handlePriceChange(channel.id, 'costPrice', e.target.value)}
                  placeholder="0"
                  className="w-full pr-12"
                  min="0"
                  step="0.01"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-text-muted text-sm">
                    {/* Assuming IRR as default currency for now */}
                    ﷼
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pricing Tips (remains unchanged) */}
      <div className="bg-surface-700 rounded-lg p-4 mt-6">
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
  );
};

export default ProductPricing;