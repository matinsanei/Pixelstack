import React from 'react';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const ProductMetadataManager = ({ metadata, onMetadataChange }) => {
  const handleInputChange = (index, field, value) => {
    const updatedMetadata = [...metadata];
    updatedMetadata[index][field] = value;
    onMetadataChange(updatedMetadata);
  };

  const handleAddRow = () => {
    onMetadataChange([...metadata, { key: '', value: '' }]);
  };

  const handleRemoveRow = (index) => {
    const updatedMetadata = metadata.filter((_, i) => i !== index);
    onMetadataChange(updatedMetadata);
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <h3 className="text-lg font-semibold text-text-primary mb-4">Metadata</h3>
      <div className="space-y-4">
        {metadata.map((item, index) => (
          <div key={index} className="flex items-center space-x-4 rtl:space-x-reverse">
            <Input
              type="text"
              placeholder="Key (e.g., 'Material')"
              value={item.key}
              onChange={(e) => handleInputChange(index, 'key', e.target.value)}
              className="flex-1"
            />
            <Input
              type="text"
              placeholder="Value (e.g., 'Cotton')"
              value={item.value}
              onChange={(e) => handleInputChange(index, 'value', e.target.value)}
              className="flex-1"
            />
            <Button
              variant="danger"
              size="sm"
              onClick={() => handleRemoveRow(index)}
              className="p-2 h-10"
            >
              <Icon name="Trash2" size={16} />
            </Button>
          </div>
        ))}
      </div>
      <Button
        variant="secondary"
        onClick={handleAddRow}
        className="mt-4 flex items-center space-x-2 rtl:space-x-reverse"
      >
        <Icon name="Plus" size={16} />
        <span>Add Metadata Field</span>
      </Button>
    </div>
  );
};

export default ProductMetadataManager;
