/**
 * Template System
 * Centralized management of premium templates
 */

import { PremiumLandingTemplate } from './PremiumLandingTemplate';
import { PortfolioTemplate } from './PortfolioTemplate';
import { DashboardTemplate } from './DashboardTemplate';

export const TEMPLATES = [
  PremiumLandingTemplate,
  PortfolioTemplate,
  DashboardTemplate,
];

export class TemplateManager {
  constructor() {
    this.templates = new Map();
    this.loadTemplates();
  }

  loadTemplates() {
    TEMPLATES.forEach((template) => {
      this.templates.set(template.id, template);
    });
  }

  getAllTemplates() {
    return Array.from(this.templates.values());
  }

  getTemplate(id) {
    return this.templates.get(id);
  }

  getTemplatesByCategory(category) {
    return this.getAllTemplates().filter((t) => t.category === category);
  }

  searchTemplates(query) {
    const lowercaseQuery = query.toLowerCase();
    return this.getAllTemplates().filter(
      (t) =>
        t.name.toLowerCase().includes(lowercaseQuery) ||
        t.description.toLowerCase().includes(lowercaseQuery) ||
        t.tags.some((tag) => tag.toLowerCase().includes(lowercaseQuery))
    );
  }

  instantiateTemplate(templateId, customizations) {
    const template = this.getTemplate(templateId);
    if (!template) return null;

    const structure = JSON.parse(JSON.stringify(template.structure));

    if (customizations) {
      this.applyCustomizations(structure, customizations);
    }

    return structure;
  }

  applyCustomizations(node, customizations) {
    if (customizations[node.id]) {
      const custom = customizations[node.id];
      if (custom.props) {
        node.props = { ...node.props, ...custom.props };
      }
      if (custom.children !== undefined) {
        node.children = custom.children;
      }
    }

    if (Array.isArray(node.children)) {
      node.children.forEach((child) => {
        if (typeof child !== 'string') {
          this.applyCustomizations(child, customizations);
        }
      });
    }
  }

  generateCode(templateId, options) {
    const structure = this.instantiateTemplate(templateId, options?.customizations);
    if (!structure) return null;
    return `// Generated code for template: ${templateId}`;
  }

  getTemplatePreview(templateId) {
    const template = this.getTemplate(templateId);
    if (!template) return undefined;

    return {
      id: template.id,
      name: template.name,
      category: template.category,
      description: template.description,
      thumbnail: template.thumbnail,
      tags: template.tags,
    };
  }

  getCategories() {
    const categories = new Set();
    this.getAllTemplates().forEach((t) => categories.add(t.category));
    return Array.from(categories);
  }
}

export const templateManager = new TemplateManager();
export { PremiumLandingTemplate, PortfolioTemplate, DashboardTemplate };