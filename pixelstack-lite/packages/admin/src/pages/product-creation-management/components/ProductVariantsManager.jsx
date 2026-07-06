import React, { useState } from 'react';
import { gql, useMutation } from '@apollo/client';
import { toast } from 'react-toastify';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

// 1. GraphQL Mutations
const CREATE_PRODUCT_VARIANT_MUTATION = gql`
  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {
    productVariantCreate(input: $input) {
      productVariant {
        id
        name
        sku
        attributes {
          attribute { id }
          values { id name }
        }
      }
      errors { field message }
    }
  }
`;

const ATTRIBUTE_CREATE_MUTATION = gql`
  mutation AttributeCreate($input: AttributeCreateInput!) {
    attributeCreate(input: $input) {
      attribute {
        id
        name
        slug
        choices(first: 100) {
          edges { node { id name } }
        }
      }
      errors { field message }
    }
  }
`;

const ATTRIBUTE_VALUE_CREATE_MUTATION = gql`
  mutation AttributeValueCreate($attributeId: ID!, $input: AttributeValueCreateInput!) {
    attributeValueCreate(attribute: $attributeId, input: $input) {
      attributeValue { id name slug }
      errors { field message }
    }
  }
`;

// 2. Component
const ProductVariantsManager = ({
  productId,
  availableAttributes = [],
  attributes,
  onAttributesChange,
  variants,
  onVariantsChange
}) => {
  // 3. State Management
  const [selectedAttributeId, setSelectedAttributeId] = useState('');
  const [selectedValues, setSelectedValues] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newAttributeName, setNewAttributeName] = useState('');
  const [newAttributeValues, setNewAttributeValues] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [createVariant, { loading: variantCreationLoading }] = useMutation(CREATE_PRODUCT_VARIANT_MUTATION);
  const [createAttribute, { loading: creatingAttribute }] = useMutation(ATTRIBUTE_CREATE_MUTATION);
  const [createAttributeValue, { loading: creatingAttributeValue }] = useMutation(ATTRIBUTE_VALUE_CREATE_MUTATION);

  // Helper: get value name from availableAttributes
  const getValueName = (attributeId, valueId) => {
    const attr = availableAttributes.find(a => a.id === attributeId);
    if (!attr) return valueId;
    const val = (attr.values || []).find(v => v.id === valueId);
    return val ? val.name : valueId;
  };

  // 4. Variant Generation Logic
  const generateVariants = async () => {
    if (!productId || !attributes.length) {
      onVariantsChange([]);
      return;
    }
    setIsGenerating(true);

    // Generate all combinations
    const generateCombinations = (arrays) => {
      if (arrays.length === 0) return [[]];
      if (arrays.length === 1) return arrays[0].map(item => [item]);
      const result = [];
      const restCombinations = generateCombinations(arrays.slice(1));
      for (const item of arrays[0]) {
        for (const rest of restCombinations) {
          result.push([item, ...rest]);
        }
      }
      return result;
    };

    const attributeValueArrays = attributes.map(attr =>
      attr.values.map(valueId => ({
        attributeId: attr.id,
        valueId,
        valueName: getValueName(attr.id, valueId)
      }))
    );

    const combinations = generateCombinations(attributeValueArrays);
    const newVariants = [];

    for (const combination of combinations) {
      const variantName = combination.map(c => c.valueName).join(' / ');
      const variantAttributes = combination.map(c => ({
        id: c.attributeId,
        values: [c.valueId] // فقط id
      }));
      const variantInput = {
        product: productId,
        sku: `SKU-${variantName.replace(/\s/g, '-')}`,
        name: variantName,
        attributes: variantAttributes
      };
      try {
        const result = await createVariant({ variables: { input: variantInput } });
        const errors = result?.data?.productVariantCreate?.errors;
        if (errors && errors.length > 0) {
          toast.error(errors[0].message || 'خطا در ساخت واریانت');
          continue;
        }
        const createdVariant = result?.data?.productVariantCreate?.productVariant;
        if (createdVariant) {
          newVariants.push(createdVariant);
        }
      } catch (err) {
        toast.error('خطا در ارتباط با سرور برای ساخت واریانت');
        continue;
      }
    }
    onVariantsChange(newVariants);
    setIsGenerating(false);
  };

  // 5. Attribute creation logic
  const handleCreateNewAttribute = async () => {
    if (!newAttributeName.trim()) {
      toast.error('نام ویژگی را وارد کنید');
      return;
    }
    setCreatingNew(true);
    try {
      const { data } = await createAttribute({
        variables: {
          input: {
            name: newAttributeName,
            type: 'PRODUCT_TYPE',
            inputType: 'DROPDOWN',
            entityType: 'PRODUCT',
            values: []
          }
        }
      });
      const errors = data?.attributeCreate?.errors;
      if (errors && errors.length > 0) {
        toast.error(errors[0].message || 'خطا در ساخت ویژگی');
        setCreatingNew(false);
        return;
      }
      const newAttr = data?.attributeCreate?.attribute;
      if (!newAttr) {
        toast.error('ویژگی جدید ساخته نشد');
        setCreatingNew(false);
        return;
      }
      const newAttributeId = newAttr.id;
      const valuesArr = newAttributeValues.split(',').map(v => v.trim()).filter(Boolean);
      for (const valueName of valuesArr) {
        const { data: valueData } = await createAttributeValue({
          variables: {
            attributeId: newAttributeId,
            input: { name: valueName }
          }
        });
        const valueErrors = valueData?.attributeValueCreate?.errors;
        if (valueErrors && valueErrors.length > 0) {
          toast.error(valueErrors[0].message || 'خطا در ساخت مقدار ویژگی');
        }
      }
      toast.success('ویژگی جدید با موفقیت ساخته شد');
      setNewAttributeName('');
      setNewAttributeValues('');
      setShowCreateForm(false);
    } catch (err) {
      toast.error('خطا در ساخت ویژگی جدید');
    } finally {
      setCreatingNew(false);
    }
  };

  // Attribute add/remove helpers
  const addAttribute = () => {
    if (!selectedAttributeId) return;
    const attr = availableAttributes.find(a => a.id === selectedAttributeId);
    if (!attr) return;
    const newAttribute = {
      id: attr.id,
      name: attr.name,
      values: [...selectedValues]
    };
    onAttributesChange([...attributes, newAttribute]);
    setSelectedAttributeId('');
    setSelectedValues([]);
  };

  const removeAttribute = (attributeId) => {
    onAttributesChange(attributes.filter(attr => attr.id !== attributeId));
    generateVariants();
  };

  const updateAttributeValues = (attributeId, valuesString) => {
    const attr = availableAttributes.find(a => a.id === attributeId);
    if (!attr) return;
    const names = valuesString.split(',').map(v => v.trim()).filter(Boolean);
    const valueIds = attr.values.filter(v => names.includes(v.name)).map(v => v.id);
    const updatedAttributes = attributes.map(attrObj =>
      attrObj.id === attributeId
        ? { ...attrObj, values: valueIds }
        : attrObj
    );
    onAttributesChange(updatedAttributes);
  };

  // Variant update/remove helpers
  const updateVariant = (variantId, field, value) => {
    const updatedVariants = variants.map(variant =>
      variant.id === variantId ? { ...variant, [field]: value } : variant
    );
    onVariantsChange(updatedVariants);
  };

  const removeVariant = (variantId) => {
    onVariantsChange(variants.filter(variant => variant.id !== variantId));
  };

  // 6. Render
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
          <div className="bg-surface-700 rounded-lg p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="flex flex-col">
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Attribute Name
                </label>
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <select
                    className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2"
                    value={selectedAttributeId}
                    onChange={e => setSelectedAttributeId(e.target.value)}
                  >
                    <option value="">Select attribute...</option>
                    {availableAttributes.map(attr => (
                      <option key={attr.id} value={attr.id}>{attr.name}</option>
                    ))}
                  </select>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreateForm(true)}
                    className="ml-2 rtl:ml-0 rtl:mr-2"
                  >
                    <Icon name="Plus" size={16} />
                    <span className="sr-only">Create New Attribute</span>
                  </Button>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-text-secondary mb-2">
                  Values
                </label>
                <select
                  multiple
                  className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2"
                  value={selectedValues}
                  onChange={e => {
                    const options = Array.from(e.target.selectedOptions).map(o => o.value);
                    setSelectedValues(options);
                  }}
                  disabled={!selectedAttributeId}
                >
                  {selectedAttributeId && (availableAttributes.find(a => a.id === selectedAttributeId)?.values || []).map(val => (
                    <option key={val.id} value={val.id}>{val.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={addAttribute}
              disabled={!selectedAttributeId}
              className="w-full md:w-auto"
            >
              <Icon name="Plus" size={16} className="mr-2" />
              Add Attribute
            </Button>

            {/* Create Attribute Form */}
            {showCreateForm && (
              <div className="mt-4 bg-surface-600 rounded-lg p-4 border border-border">
                <h5 className="text-sm font-semibold mb-2">ایجاد ویژگی جدید</h5>
                <div className="mb-2">
                  <Input
                    type="text"
                    placeholder="نام ویژگی جدید"
                    value={newAttributeName}
                    onChange={e => setNewAttributeName(e.target.value)}
                    className="mb-2"
                  />
                  <Input
                    type="text"
                    placeholder="مقادیر (با ویرگول جدا کنید)"
                    value={newAttributeValues}
                    onChange={e => setNewAttributeValues(e.target.value)}
                  />
                </div>
                <div className="flex space-x-2 rtl:space-x-reverse">
                  <Button
                    variant="primary"
                    onClick={handleCreateNewAttribute}
                    disabled={creatingNew || creatingAttribute || creatingAttributeValue}
                    loading={creatingNew || creatingAttribute || creatingAttributeValue}
                  >
                    ذخیره ویژگی جدید
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setShowCreateForm(false)}
                    disabled={creatingNew}
                  >
                    انصراف
                  </Button>
                </div>
              </div>
            )}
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
                        value={attribute.values.map(valId => getValueName(attribute.id, valId)).join(', ')}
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
                disabled={isGenerating || variantCreationLoading}
                loading={isGenerating || variantCreationLoading}
              >
                <Icon name="Zap" size={16} className="mr-2" />
                {isGenerating || variantCreationLoading ? 'Generating variants...' : `Generate All Variants (${attributes.reduce((acc, attr) => acc * attr.values.length, 1)} combos)`}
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
                  {/* روی هر واریانت یک حلقه می‌زنیم تا یک سطر <tr> در جدول بسازیم */}
                  {variants.map((variant, index) => (
                    <tr key={variant.id || index} className="hover:bg-surface-600">
                      
                      {/* ستون نام واریانت */}
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-text-primary">
                        {variant.name}
                      </td>
                      
                      {/* ================================================================ */}
                      {/* >> این بخش کلیدی و اصلاح شده است که باگ را برطرف می‌کند << */}
                      {/* روی هر ویژگی که در هدر جدول تعریف شده، حلقه می‌زنیم تا ستون‌ها <td> را بسازیم */}
                      {attributes.map((columnAttribute) => {
                        const variantAttribute = variant.attributes?.find(
                          (attr) => attr.attribute.id === columnAttribute.id
                        );
                        // اگر چند مقدار دارد، همه را با کاما جدا کن
                        const valueNames = (variantAttribute?.values || [])
                          .map(val => getValueName(columnAttribute.id, val.id))
                          .join(', ') || '-';
                        return (
                          <td key={columnAttribute.id} className="px-4 py-3 whitespace-nowrap text-sm text-text-secondary">
                            {valueNames}
                          </td>
                        );
                      })}
                      {/* ================================================================ */}

                      {/* بقیه ستون‌ها مثل SKU، قیمت و موجودی */}
                      <td className="px-4 py-3">
                        <Input
                          value={variant.sku || ''}
                          onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}
                          className="text-sm w-32"
                          placeholder="SKU"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          value={variant.price || ''}
                          onChange={(e) => updateVariant(variant.id, 'price', parseFloat(e.target.value) || 0)}
                          className="text-sm w-28"
                          placeholder="0"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          value={variant.stock || ''}
                          onChange={(e) => updateVariant(variant.id, 'stock', parseInt(e.target.value) || 0)}
                          className="text-sm w-20"
                          placeholder="0"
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