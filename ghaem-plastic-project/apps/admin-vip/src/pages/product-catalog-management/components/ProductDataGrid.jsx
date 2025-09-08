import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

// =================================================================
// Helper Functions
// =================================================================
const formatPrice = (price) =>
  new Intl.NumberFormat('fa-IR', { style: 'currency', currency: 'IRR', minimumFractionDigits: 0 }).format(price);

const formatStock = (stock) => new Intl.NumberFormat('fa-IR').format(stock);

const getStockStatus = (stock) => {
  if (stock === null) return { label: 'عدم دسترسی', color: 'text-gray-500', bg: 'bg-gray-100' };
  if (stock === 0) return { label: 'ناموجود', color: 'text-error', bg: 'bg-error bg-opacity-10' };
  if (stock <= 10) return { label: 'موجودی کم', color: 'text-warning', bg: 'bg-warning bg-opacity-10' };
  return { label: 'موجود', color: 'text-success', bg: 'bg-success bg-opacity-10' };
};

const getPublishStatus = (status) =>
  status === 'published'
    ? { label: 'منتشر شده', color: 'text-success', bg: 'bg-success bg-opacity-10' }
    : { label: 'پیش‌نویس', color: 'text-warning', bg: 'bg-warning bg-opacity-10' };

// =================================================================
// Main Component
// =================================================================
const ProductDataGrid = ({
  loading,
  products,
  selectedProducts,
  onProductSelect,
  onProductEdit,
  onProductDelete,
  onBulkAction,
  sortConfig,
  onSort,
}) => {
  const getSortIcon = (field) =>
    sortConfig.field !== field ? 'ArrowUpDown' : sortConfig.direction === 'ASC' ? 'ArrowUp' : 'ArrowDown';

  const isAllSelected = products.length > 0 && selectedProducts.length === products.length;
  const isIndeterminate = selectedProducts.length > 0 && selectedProducts.length < products.length;

  const handleSelectAll = (e) => {
    onProductSelect(e.target.checked ? products.map((p) => p.id) : []);
  };
  
  const handleSelectOne = (e, productId) => {
      if (e.target.checked) {
          onProductSelect([...selectedProducts, productId]);
      } else {
          onProductSelect(selectedProducts.filter(id => id !== productId));
      }
  };
  
  if (loading) {
    return (
        <div className="flex items-center justify-center h-96">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                <span className="text-text-secondary">در حال بارگذاری محصولات...</span>
            </div>
        </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg border border-border overflow-hidden">
      <div className="border-b border-border bg-surface-700 px-6 py-4">
        <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-text-primary">محصولات ({products.length})</h3>
            {selectedProducts.length > 0 && (
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                    <span className="text-sm text-text-secondary">{selectedProducts.length} انتخاب شده</span>
                    <Button variant="secondary" size="sm" onClick={() => onBulkAction('publish')}>انتشار</Button>
                    <Button variant="secondary" size="sm" onClick={() => onBulkAction('unpublish')}>لغو انتشار</Button>
                    <Button variant="danger" size="sm" onClick={() => onBulkAction('delete')}>حذف</Button>
                </div>
            )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-700 border-b border-border">
            <tr>
              <th className="w-12 px-6 py-4">
                <input type="checkbox" checked={isAllSelected} ref={(el) => el && (el.indeterminate = isIndeterminate)} onChange={handleSelectAll} />
              </th>
              <th className="px-6 py-4 text-right">محصول</th>
              <th className="px-6 py-4 text-right">اسلاگ</th>
              <th className="px-6 py-4 text-right">موجودی</th>
              <th className="px-6 py-4 text-right">قیمت</th>
              <th className="px-6 py-4 text-right">وضعیت</th>
              <th className="px-6 py-4 text-right">اقدامات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((product) => {
              const stockStatus = getStockStatus(product.stock);
              const publishStatus = getPublishStatus(product.status);
              return (
                <tr key={product.id} className={selectedProducts.includes(product.id) ? 'bg-primary bg-opacity-5' : ''}>
                  <td className="px-6 py-4">
                    <input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={(e) => handleSelectOne(e, product.id)} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-4 rtl:space-x-reverse">
                        <div className="w-12 h-12 bg-surface-700 rounded-lg overflow-hidden">
                            {product.image ? <img src={product.image} alt={product.name} className="w-full h-full object-cover" /> : <Icon name="Package" size={20} />}
                        </div>
                        <div>
                            <h4 className="font-medium">{product.name}</h4>
                            <p className="text-xs text-text-muted">{product.category}</p>
                        </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">{product.sku}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                     <span>{product.stock !== null ? formatStock(product.stock) : '—'}</span>
                      <span className={`text-xs px-2 py-1 rounded-full ${stockStatus.bg} ${stockStatus.color} w-fit`}>{stockStatus.label}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">{formatPrice(product.price)}</td>
                  <td className="px-6 py-4"><span className={`text-xs px-2 py-1 rounded-full ${publishStatus.bg} ${publishStatus.color}`}>{publishStatus.label}</span></td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                        <Button variant="ghost" size="sm" onClick={() => onProductEdit(product.id)}><Icon name="Edit" size={16} /></Button>
                        <Button variant="ghost" size="sm" onClick={() => onProductDelete(product.id)} className="text-error"><Icon name="Trash2" size={16} /></Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!products.length && !loading && (
          <div className="px-6 py-12 text-center">
            <Icon name="Package" size={48} color="#4A5568" className="mx-auto mb-4" />
            <h3 className="text-lg font-medium">هیچ محصولی با این فیلترها یافت نشد</h3>
            <p className="text-sm text-text-muted">فیلترهای خود را تغییر دهید یا یک محصول جدید اضافه کنید.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductDataGrid;