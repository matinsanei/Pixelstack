import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const ProductVariantsManager = ({ 
  variants, 
  onVariantsChange, 
  attributes, 
  onAttributesChange 
}) => {
  const [newAttributeName, setNewAttributeName] = useState('');
  const [newAttributeValues, setNewAttributeValues] = useState('');

  const addAttribute = () => {
    if (!newAttributeName.trim() || !newAttributeValues.trim()) return;

    const values = newAttributeValues.split(',').map(v => v.trim()).filter(v => v);
    if (values.length === 0) return;

    const newAttribute = {
      id: Date.now(),
      name: newAttributeName.trim(),
      values: values
    };

    onAttributesChange([...attributes, newAttribute]);
    setNewAttributeName('');
    setNewAttributeValues('');
  };

  const removeAttribute = (attributeId) => {
    const nextAttributes = attributes.filter(attr => attr.id !== attributeId);
    onAttributesChange(nextAttributes);
    // Regenerate variants after removing attribute
    generateVariants(nextAttributes);
  };

  const updateAttributeValues = (attributeId, values) => {
    const updatedAttributes = attributes.map(attr =>
      attr.id === attributeId 
        ? { ...attr, values: values.split(',').map(v => v.trim()).filter(v => v) }
        : attr
    );
    onAttributesChange(updatedAttributes);
  };

  const generateVariants = (sourceAttributes) => {
    const attrs = Array.isArray(sourceAttributes) ? sourceAttributes : attributes;
    if (attrs.length === 0) {
      onVariantsChange([]);
      return;
    }

    // Generate all possible combinations
    const generateCombinations = (arrays) => {
      if (arrays.length === 0) return [[]];
      if (arrays.length === 1) return arrays[0].map(item => [item]);

      const result = [];
      const restCombinations = generateCombinations(arrays.slice(1));

      for (const item of arrays[0]) {
        for (const restCombination of restCombinations) {
          result.push([item, ...restCombination]);
        }
      }

      return result;
    };

    const attributeValueArrays = attrs.map(attr => 
      attr.values.map(value => ({ attributeId: attr.id, attributeName: attr.name, value }))
    );

    const combinations = generateCombinations(attributeValueArrays);

    const newVariants = combinations.map((combination, index) => {
      // Check if variant already exists
      const existingVariant = variants.find(variant => {
        const variantAttrs = variant.attributes || {};
        // The combination must match EXACTLY: a subset match would reuse a
        // variant that still carries a deleted attribute (e.g. Size) and would
        // keep showing it after the user removed that attribute.
        if (Object.keys(variantAttrs).length !== combination.length) return false;
        return combination.every(({ attributeId, value }) =>
          variantAttrs[attributeId] === value
        );
      });

      const variantName = combination.map(({ value }) => value).join(' - ');
      const nextAttributes = {};
      combination.forEach(({ attributeId, value }) => {
        nextAttributes[attributeId] = value;
      });

      if (existingVariant) {
        return {
          ...existingVariant,
          name: variantName,
          attributes: nextAttributes,
        };
      }

      // Create new variant
      return {
        id: Date.now() + index,
        name: variantName,
        attributes: nextAttributes,
        sku: '',
        price: 0,
        stock: 0,
        isActive: true
      };
    });

    onVariantsChange(newVariants);
  };

  const updateVariant = (variantId, field, value) => {
    const updatedVariants = variants.map(variant =>
      variant.id === variantId ? { ...variant, [field]: value } : variant
    );
    onVariantsChange(updatedVariants);
  };

  const removeVariant = (variantId) => {
    onVariantsChange(variants.filter(variant => variant.id !== variantId));
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US').format(price);
  };

  const getAttributeName = (attributeId) => {
    return attributes.find(attr => attr.id === attributeId)?.name || '';
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-warning bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-warning">5</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Product Variants & Attributes</h3>
          <p className="text-sm text-text-secondary">Define product variations like size, color, material</p>
        </div>
      </div>

      <div className="space-y-8">
        {/* Attribute Definition */}
        <div>
          <h4 className="text-sm font-medium text-text-secondary mb-4">Define Attributes</h4>
          
          {/* Add New Attribute */}
          <div className="bg-surface-700 rounded-lg p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Attribute Name
                </label>
                <Input
                  type="text"
                  placeholder="e.g., Color, Size, Material"
                  value={newAttributeName}
                  onChange={(e) => setNewAttributeName(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Values (comma-separated)
                </label>
                <Input
                  type="text"
                  placeholder="e.g., Red, Blue, Green or Small, Medium, Large"
                  value={newAttributeValues}
                  onChange={(e) => setNewAttributeValues(e.target.value)}
                />
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={addAttribute}
              disabled={!newAttributeName.trim() || !newAttributeValues.trim()}
              className="w-full md:w-auto"
            >
              <Icon name="Plus" size={16} className="mr-2" />
              Add Attribute
            </Button>
          </div>

          {/* Existing Attributes */}
          {attributes.length > 0 && (
            <div className="space-y-3">
              {attributes.map((attribute) => (
                <div key={attribute.id} className="bg-surface-700 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
                        <h5 className="text-sm font-medium text-text-primary">
                          {attribute.name}
                        </h5>
                        <span className="text-xs text-text-muted px-2 py-1 bg-surface rounded">
                          {attribute.values.length} values
                        </span>
                      </div>
                      <Input
                        type="text"
                        value={attribute.values.join(', ')}
                        onChange={(e) => updateAttributeValues(attribute.id, e.target.value)}
                        className="text-sm"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeAttribute(attribute.id)}
                      className="text-error hover:text-error hover:bg-error hover:bg-opacity-10 ml-3 rtl:ml-0 rtl:mr-3"
                    >
                      <Icon name="Trash2" size={16} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Generate Variants Button */}
          {attributes.length > 0 && (
            <div className="mt-4">
              <Button
                variant="primary"
                onClick={generateVariants}
                className="w-full md:w-auto"
              >
                <Icon name="Zap" size={16} className="mr-2" />
                Generate All Variants ({attributes.reduce((acc, attr) => acc * attr.values.length, 1)} combinations)
              </Button>
            </div>
          )}
        </div>

        {/* Variants Table */}
        {variants.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-medium text-text-secondary">
                Generated Variants ({variants.length})
              </h4>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onVariantsChange([])}
              >
                Clear All Variants
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full bg-surface-700 rounded-lg">
                <thead className="border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                      Variant
                    </th>
                    {attributes.map((attribute) => (
                      <th key={attribute.id} className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                        {attribute.name}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                      SKU
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                      Price (IRR)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                      Stock
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-text-secondary uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {variants.map((variant) => (
                    <tr key={variant.id} className="hover:bg-surface-600">
                      <td className="px-4 py-3 text-sm text-text-primary font-medium">
                        {variant.name}
                      </td>
                      {attributes.map((attribute) => (
                        <td key={attribute.id} className="px-4 py-3 text-sm text-text-secondary">
                          {variant.attributes[attribute.id] || '-'}
                        </td>
                      ))}
                      <td className="px-4 py-3">
                        <Input
                          type="text"
                          value={variant.sku}
                          onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}
                          placeholder="SKU"
                          className="text-sm w-24"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          value={variant.price}
                          onChange={(e) => updateVariant(variant.id, 'price', parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="text-sm w-28"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          value={variant.stock}
                          onChange={(e) => updateVariant(variant.id, 'stock', parseInt(e.target.value) || 0)}
                          placeholder="0"
                          className="text-sm w-20"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={variant.isActive ? 'active' : 'inactive'}
                          onChange={(e) => updateVariant(variant.id, 'isActive', e.target.value === 'active')}
                          className="text-sm bg-surface border border-border rounded px-2 py-1 text-text-primary"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeVariant(variant.id)}
                          className="text-error hover:text-error hover:bg-error hover:bg-opacity-10"
                        >
                          <Icon name="Trash2" size={14} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {attributes.length === 0 && (
          <div className="text-center py-8 text-text-muted">
            <Icon name="Package" size={48} color="#4A5568" className="mx-auto mb-4" />
            <p className="text-sm">
              Add attributes like color, size, or material to create product variants
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductVariantsManager;