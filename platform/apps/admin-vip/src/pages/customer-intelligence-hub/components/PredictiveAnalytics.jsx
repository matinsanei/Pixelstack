import React from 'react';
import Icon from '../../../components/AppIcon';

const PredictiveAnalytics = ({ predictiveData = {} }) => {
  // Extract data from API format
  const {
    modelAccuracy,
    lastUpdated,
    nextPurchase = {},
    churnRisk = {},
    ltvPrediction = {},
    productRecommendation = {},
    seasonalTrend = {},
    churn = {}
  } = predictiveData;

  const formatTimeAgo = (timestamp) => {
    if (!timestamp) return 'نامشخص';
    const now = new Date();
    const time = new Date(timestamp);
    const diffInHours = Math.floor((now - time) / (1000 * 60 * 60));
    return `${diffInHours} ساعت پیش`;
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-text-primary font-heading">تحلیل‌های پیش‌بینانه</h3>
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          {modelAccuracy && (
            <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary">
              <Icon name="Target" size={16} />
              <span>دقت مدل: {modelAccuracy}%</span>
            </div>
          )}
          {lastUpdated && (
            <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary">
              <Icon name="Clock" size={16} />
              <span>آخرین بروزرسانی: {formatTimeAgo(lastUpdated)}</span>
            </div>
          )}
          <Icon name="Brain" size={20} color="#00D4AA" />
        </div>
      </div>

      <div className="space-y-4">
        {/* Next Purchase Prediction */}
        {nextPurchase.prediction && (
          <div className="p-4 bg-surface-700 rounded-lg border-l-4 border-accent">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-accent bg-opacity-20 rounded-lg flex items-center justify-center">
                  <Icon name="ShoppingCart" size={20} color="#00D4AA" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary">خرید بعدی</h4>
                  <p className="text-xs text-text-muted">{nextPurchase.details || ''}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-accent">{nextPurchase.prediction}</div>
                <div className="text-xs text-text-secondary">اطمینان: {nextPurchase.confidence}</div>
              </div>
            </div>
          </div>
        )}

        {/* Churn Risk */}
        {churnRisk.prediction && (
          <div className="p-4 bg-surface-700 rounded-lg border-l-4 border-error">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-error bg-opacity-20 rounded-lg flex items-center justify-center">
                  <Icon name="UserX" size={20} color="#F56565" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary">ریسک ریزش مشتری</h4>
                  <p className="text-xs text-text-muted">{churnRisk.details || ''}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-error">{churnRisk.prediction}</div>
                <div className="text-xs text-text-secondary">اطمینان: {churnRisk.confidence}</div>
              </div>
            </div>
          </div>
        )}

        {/* LTV Prediction */}
        {ltvPrediction.prediction && (
          <div className="p-4 bg-surface-700 rounded-lg border-l-4 border-success">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-success bg-opacity-20 rounded-lg flex items-center justify-center">
                  <Icon name="DollarSign" size={20} color="#48BB78" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary">پیش‌بینی ارزش طول عمر</h4>
                  <p className="text-xs text-text-muted">{ltvPrediction.details || ''}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-success">{ltvPrediction.prediction}</div>
                <div className="text-xs text-text-secondary">اطمینان: {ltvPrediction.confidence}</div>
              </div>
            </div>
          </div>
        )}

        {/* Product Recommendation */}
        {productRecommendation.topProducts && productRecommendation.topProducts.length > 0 && (
          <div className="p-4 bg-surface-700 rounded-lg border-l-4 border-primary">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-primary bg-opacity-20 rounded-lg flex items-center justify-center">
                  <Icon name="Package" size={20} color="#0066CC" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-text-primary">توصیه محصولات</h4>
                  <div className="mt-2 space-y-1">
                    {productRecommendation.topProducts.slice(0, 3).map((product, index) => (
                      <div key={index} className="flex items-center justify-between text-xs">
                        <span className="text-text-secondary">{product.name}</span>
                        <span className="text-primary font-medium">{product.confidence}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Seasonal Trend */}
        {seasonalTrend.trend && (
          <div className="p-4 bg-surface-700 rounded-lg border-l-4 border-warning">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-warning bg-opacity-20 rounded-lg flex items-center justify-center">
                  <Icon name="TrendingUp" size={20} color="#ED8936" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary">روند فصلی</h4>
                  <p className="text-xs text-text-muted">{seasonalTrend.details || ''}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-warning">{seasonalTrend.trend}</div>
                <div className="text-xs text-text-secondary">{seasonalTrend.period}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Model Info Footer */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Target" size={16} color="#00D4AA" />
            <span className="text-text-secondary">
              دقت مدل: <span className="text-accent font-bold">85%</span>
            </span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="RefreshCw" size={16} color="#A0AEC0" />
            <span className="text-text-muted">آخرین بروزرسانی: 2 ساعت پیش</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PredictiveAnalytics;